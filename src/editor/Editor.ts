import {
  ActiveSelection,
  Canvas,
  Ellipse,
  FabricImage,
  FabricObject,
  Group,
  IText,
  Path,
  PencilBrush,
  Point,
  Rect,
  Textbox,
  util,
} from 'fabric'
import type { TPointerEventInfo, TPointerEvent } from 'fabric'
import { DEFAULT_FONT, ensureFont } from '../lib/fonts'
import { getAssetBlob, getAssetUrl, putAsset } from '../lib/storage'
import { removeImageBackground, type BgProgress } from '../lib/bgRemove'
import type { DesignDoc, PageData } from '../lib/types'
import { uid } from '../lib/types'
import { ACCENT, CUSTOM_PROPS, WORKSPACE_BG, setupFabric, styleControls } from './setup'
import { createLine, createShape, type LineSettings } from './shapes'
import { applyImageLook, applyTextEffect, setTextColor, textColor, type TextEffectId } from './effects'
import { enliven } from './render'

type Obj = Record<string, unknown>

export type EObj = FabricObject & {
  eid?: string
  ename?: string
  elocked?: boolean
  eAsset?: string
  eOrigAsset?: string
  eRadius?: number
  eLine?: LineSettings
  eAutoW?: boolean
  eShape?: string
  eFx?: TextEffectId
  eFxColor?: string
}

export type SelKind = 'none' | 'text' | 'shape' | 'line' | 'image' | 'drawing' | 'group' | 'multi'
export type DrawMode = 'off' | 'pen' | 'marker' | 'highlighter'

export interface ScreenRect {
  left: number
  top: number
  width: number
  height: number
}

const e = (o: FabricObject | undefined | null) => o as EObj

let clipboard: { objects: Obj[]; pageId: string; pastes: number } | null = null

const isTyping = (t: EventTarget | null) => {
  const el = t as HTMLElement | null
  if (!el) return false
  const tag = el.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable
}

export class Editor {
  readonly canvas: Canvas
  doc: DesignDoc
  pageIndex = 0
  version = 0
  zoom = 1
  isTransforming = false
  draw = { mode: 'off' as DrawMode, color: '#1d1f2b', size: 8 }

  /** Called after any change that should be saved. */
  onDirty?: () => void
  /** Called on right-click with viewport (client) coordinates. */
  onContextMenu?: (x: number, y: number) => void
  /** Called when image files are pasted. */
  onPasteFiles?: (files: File[]) => void

  private host: HTMLElement
  private listeners = new Set<() => void>()
  private histories = new Map<string, { stack: string[]; index: number }>()
  private loading = 0
  private loadToken = 0
  private guides: { v: number[]; h: number[] } = { v: [], h: [] }
  private spaceDown = false
  private panFrom: Point | null = null
  private autoFit = true
  private ro: ResizeObserver
  private rafQueued = false
  private historyTimer: number | undefined
  private disposed = false

  constructor(canvasEl: HTMLCanvasElement, host: HTMLElement, doc: DesignDoc) {
    setupFabric()
    this.host = host
    this.doc = doc
    this.canvas = new Canvas(canvasEl, {
      width: host.clientWidth,
      height: host.clientHeight,
      preserveObjectStacking: true,
      stopContextMenu: true,
      fireRightClick: true,
      fireMiddleClick: true,
      selectionColor: 'rgba(91, 91, 240, 0.08)',
      selectionBorderColor: ACCENT,
      selectionLineWidth: 1,
      controlsAboveOverlay: false,
      targetFindTolerance: 6,
      uniformScaling: true,
      backgroundColor: '',
    })
    const c = this.canvas

    c.on('before:render', ({ ctx }) => this.drawWorkspace(ctx))
    c.on('after:render', ({ ctx }) => this.drawOverlay(ctx))

    c.on('object:added', ({ target }) => {
      styleControls(target)
      const t = e(target)
      if (!t.eid) t.eid = uid()
      this.applyLock(t)
      this.changed()
    })
    c.on('object:removed', () => this.changed())
    c.on('object:modified', (ev) => this.onModified(ev.target, (ev as { action?: string }).action))
    c.on('object:moving', ({ target }) => {
      this.isTransforming = true
      this.snap(target)
      this.queueNotify()
    })
    for (const name of ['object:scaling', 'object:rotating', 'object:resizing'] as const) {
      c.on(name, () => {
        this.isTransforming = true
        this.queueNotify()
      })
    }
    c.on('mouse:up', () => {
      this.panFrom = null
      if (this.isTransforming || this.guides.v.length || this.guides.h.length) {
        this.isTransforming = false
        this.guides = { v: [], h: [] }
        c.requestRenderAll()
        this.notify()
      }
    })
    c.on('selection:created', () => this.onSelection())
    c.on('selection:updated', () => this.onSelection())
    c.on('selection:cleared', () => this.onSelection())
    c.on('text:changed', ({ target }) => {
      this.fitTextWidth(target as Textbox)
      this.changed()
    })
    c.on('text:editing:exited', ({ target }) => {
      const t = target as Textbox
      if (!t.text?.trim()) c.remove(t)
      this.changed()
    })
    c.on('path:created', ({ path }) => {
      const p = e(path)
      p.eid = uid()
      p.ename = 'Drawing'
      p.set({ strokeUniform: true })
      this.changed()
    })
    c.on('mouse:wheel', (opt) => this.onWheel(opt))
    c.on('mouse:down', (opt) => this.onMouseDown(opt))
    c.on('mouse:move', (opt) => {
      if (!this.panFrom) return
      const p = opt.viewportPoint
      c.relativePan(new Point(p.x - this.panFrom.x, p.y - this.panFrom.y))
      this.panFrom = p
      this.autoFit = false
      this.queueNotify()
    })
    c.on('mouse:dblclick', (opt) => {
      const t = opt.target
      if (t instanceof Textbox && !e(t).elocked) {
        t.enterEditing()
        t.selectAll()
      }
    })

    this.ro = new ResizeObserver(() => this.onResize())
    this.ro.observe(host)
    window.addEventListener('keydown', this.onKeyDown)
    window.addEventListener('keyup', this.onKeyUp)
    window.addEventListener('paste', this.onPaste)
    window.addEventListener('copy', this.onCopyEvent)
  }

  async init() {
    await this.loadPage(0)
    this.fit()
  }

  async dispose() {
    this.disposed = true
    this.ro.disconnect()
    window.removeEventListener('keydown', this.onKeyDown)
    window.removeEventListener('keyup', this.onKeyUp)
    window.removeEventListener('paste', this.onPaste)
    window.removeEventListener('copy', this.onCopyEvent)
    window.clearTimeout(this.historyTimer)
    await this.canvas.dispose()
  }

  // ---------- subscription ----------

  subscribe = (fn: () => void) => {
    this.listeners.add(fn)
    return () => {
      this.listeners.delete(fn)
    }
  }
  getVersion = () => this.version

  notify() {
    if (this.disposed) return
    this.version++
    this.listeners.forEach((fn) => fn())
  }

  private queueNotify() {
    if (this.rafQueued) return
    this.rafQueued = true
    requestAnimationFrame(() => {
      this.rafQueued = false
      this.notify()
    })
  }

  /** Marks the design as changed: records history and triggers autosave. */
  private changed() {
    if (this.loading) return
    window.clearTimeout(this.historyTimer)
    this.historyTimer = window.setTimeout(() => this.commitHistory(), 250)
    this.onDirty?.()
    this.queueNotify()
  }

  /** Runs several edits as one undo step. */
  batch<T>(fn: () => T): T {
    this.loading++
    try {
      return fn()
    } finally {
      this.loading--
      this.changed()
    }
  }

  // ---------- rendering ----------

  private drawWorkspace(ctx: CanvasRenderingContext2D) {
    const c = this.canvas
    const v = c.viewportTransform
    ctx.save()
    ctx.fillStyle = WORKSPACE_BG
    ctx.fillRect(0, 0, c.getWidth(), c.getHeight())
    ctx.transform(v[0], v[1], v[2], v[3], v[4], v[5])
    ctx.shadowColor = 'rgba(20, 24, 45, 0.12)'
    ctx.shadowBlur = 12
    ctx.shadowOffsetY = 2
    const bg = this.page.background
    if (bg === 'transparent') {
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, this.doc.width, this.doc.height)
      ctx.shadowColor = 'transparent'
      const s = 16 / this.zoom
      ctx.fillStyle = '#e6e8ee'
      for (let y = 0; y < this.doc.height; y += s)
        for (let x = (Math.floor(y / s) % 2) * s; x < this.doc.width; x += s * 2)
          ctx.fillRect(x, y, Math.min(s, this.doc.width - x), Math.min(s, this.doc.height - y))
    } else {
      ctx.fillStyle = bg
      ctx.fillRect(0, 0, this.doc.width, this.doc.height)
    }
    ctx.restore()
  }

  private drawOverlay(ctx: CanvasRenderingContext2D) {
    const c = this.canvas
    const v = c.viewportTransform
    const W = c.getWidth()
    const H = c.getHeight()
    const x0 = v[4]
    const y0 = v[5]
    const pw = this.doc.width * v[0]
    const ph = this.doc.height * v[3]
    // Hide everything outside the page.
    ctx.save()
    ctx.beginPath()
    ctx.rect(0, 0, W, H)
    ctx.rect(x0, y0, pw, ph)
    ctx.fillStyle = WORKSPACE_BG
    ctx.fill('evenodd')
    ctx.restore()
    // Snap guides.
    if (this.guides.v.length || this.guides.h.length) {
      ctx.save()
      ctx.strokeStyle = '#ff2e8a'
      ctx.lineWidth = 1
      ctx.setLineDash([])
      for (const gx of this.guides.v) {
        const x = Math.round(gx * v[0] + v[4]) + 0.5
        ctx.beginPath()
        ctx.moveTo(x, Math.max(0, y0 - 2000))
        ctx.lineTo(x, Math.min(H, y0 + ph + 2000))
        ctx.stroke()
      }
      for (const gy of this.guides.h) {
        const y = Math.round(gy * v[3] + v[5]) + 0.5
        ctx.beginPath()
        ctx.moveTo(Math.max(0, x0 - 2000), y)
        ctx.lineTo(Math.min(W, x0 + pw + 2000), y)
        ctx.stroke()
      }
      ctx.restore()
    }
  }

  // ---------- pages ----------

  get page(): PageData {
    return this.doc.pages[this.pageIndex]
  }

  /** Writes the canvas contents into the document model. */
  syncPage() {
    if (this.loading) return
    this.page.objects = this.serialize()
  }

  serialize(): Obj[] {
    const json = this.canvas.toObject([...CUSTOM_PROPS]) as { objects: Obj[] }
    return json.objects
  }

  async loadPage(index: number) {
    const token = ++this.loadToken
    const page = this.doc.pages[index]
    const objs = await enliven(page.objects)
    if (token !== this.loadToken || this.disposed) return
    this.loading++
    this.canvas.discardActiveObject()
    this.canvas.remove(...this.canvas.getObjects())
    this.pageIndex = index
    objs.forEach((o) => this.canvas.add(o))
    this.loading--
    const h = this.histories.get(page.id)
    if (!h) this.histories.set(page.id, { stack: [this.snapshot()], index: 0 })
    this.canvas.requestRenderAll()
    this.notify()
  }

  async goToPage(index: number) {
    if (index === this.pageIndex || index < 0 || index >= this.doc.pages.length) return
    this.flushHistory()
    this.syncPage()
    await this.loadPage(index)
  }

  async addPage(afterIndex = this.pageIndex) {
    this.flushHistory()
    this.syncPage()
    const page: PageData = { id: uid(), background: '#ffffff', objects: [] }
    this.doc.pages.splice(afterIndex + 1, 0, page)
    await this.loadPage(afterIndex + 1)
    this.onDirty?.()
  }

  async duplicatePage(index = this.pageIndex) {
    this.flushHistory()
    this.syncPage()
    const src = this.doc.pages[index]
    const copy: PageData = {
      id: uid(),
      background: src.background,
      objects: JSON.parse(JSON.stringify(src.objects)).map((o: Obj) => ({ ...o, eid: uid() })),
    }
    this.doc.pages.splice(index + 1, 0, copy)
    await this.loadPage(index + 1)
    this.onDirty?.()
  }

  async deletePage(index = this.pageIndex) {
    if (this.doc.pages.length <= 1) {
      // Deleting the only page clears it instead.
      this.batch(() => this.canvas.remove(...this.canvas.getObjects()))
      this.page.background = '#ffffff'
      this.canvas.requestRenderAll()
      return
    }
    this.flushHistory()
    this.syncPage()
    const [removed] = this.doc.pages.splice(index, 1)
    this.histories.delete(removed.id)
    const next = Math.min(index, this.doc.pages.length - 1)
    this.pageIndex = -1
    await this.loadPage(next)
    this.onDirty?.()
  }

  movePage(index: number, to: number) {
    if (to < 0 || to >= this.doc.pages.length || index === to) return
    this.syncPage()
    const [p] = this.doc.pages.splice(index, 1)
    this.doc.pages.splice(to, 0, p)
    if (this.pageIndex === index) this.pageIndex = to
    else if (this.pageIndex === to) this.pageIndex = index
    this.onDirty?.()
    this.notify()
  }

  setBackground(color: string) {
    this.page.background = color
    this.canvas.requestRenderAll()
    this.changed()
  }

  /** Changes the design size; optionally scales and re-centres the content of every page. */
  async resizeDesign(width: number, height: number, scaleContent: boolean) {
    this.flushHistory()
    this.syncPage()
    const ow = this.doc.width
    const oh = this.doc.height
    if (scaleContent) {
      const s = Math.min(width / ow, height / oh)
      const dx = (width - ow * s) / 2
      const dy = (height - oh * s) / 2
      for (const p of this.doc.pages) {
        p.objects = p.objects.map((o) => {
          const n = { ...o }
          n.left = (o.left as number) * s + dx
          n.top = (o.top as number) * s + dy
          n.scaleX = ((o.scaleX as number) ?? 1) * s
          n.scaleY = ((o.scaleY as number) ?? 1) * s
          return n
        })
      }
    }
    this.doc.width = Math.round(width)
    this.doc.height = Math.round(height)
    this.histories.clear()
    await this.loadPage(this.pageIndex)
    // Bake the scale of text into font size so the toolbar shows real sizes.
    this.batch(() => this.canvas.getObjects().forEach((o) => this.normalize(o)))
    this.histories.clear()
    this.histories.set(this.page.id, { stack: [this.snapshot()], index: 0 })
    this.fit()
    this.onDirty?.()
  }

  // ---------- history ----------

  private snapshot() {
    return JSON.stringify({ bg: this.page.background, objects: this.serialize() })
  }

  private hist() {
    let h = this.histories.get(this.page.id)
    if (!h) {
      h = { stack: [this.snapshot()], index: 0 }
      this.histories.set(this.page.id, h)
    }
    return h
  }

  private commitHistory() {
    window.clearTimeout(this.historyTimer)
    this.historyTimer = undefined
    if (this.disposed || this.loading) return
    const h = this.hist()
    const s = this.snapshot()
    if (h.stack[h.index] === s) return
    h.stack = h.stack.slice(0, h.index + 1)
    h.stack.push(s)
    if (h.stack.length > 100) h.stack.shift()
    h.index = h.stack.length - 1
    this.notify()
  }

  private flushHistory() {
    if (this.historyTimer !== undefined) this.commitHistory()
  }

  get canUndo() {
    const h = this.histories.get(this.page?.id)
    return !!h && (h.index > 0 || this.historyTimer !== undefined)
  }
  get canRedo() {
    const h = this.histories.get(this.page?.id)
    return !!h && h.index < h.stack.length - 1
  }

  async undo() {
    this.flushHistory()
    const h = this.hist()
    if (h.index === 0) return
    h.index--
    await this.restore(h.stack[h.index])
  }

  async redo() {
    this.flushHistory()
    const h = this.hist()
    if (h.index >= h.stack.length - 1) return
    h.index++
    await this.restore(h.stack[h.index])
  }

  private async restore(snap: string) {
    const { bg, objects } = JSON.parse(snap) as { bg: string; objects: Obj[] }
    const objs = await enliven(objects)
    this.loading++
    this.canvas.discardActiveObject()
    this.canvas.remove(...this.canvas.getObjects())
    objs.forEach((o) => this.canvas.add(o))
    this.page.background = bg
    this.loading--
    this.canvas.requestRenderAll()
    this.onDirty?.()
    this.notify()
  }

  // ---------- view ----------

  private onResize() {
    const w = this.host.clientWidth
    const h = this.host.clientHeight
    if (!w || !h) return
    this.canvas.setDimensions({ width: w, height: h })
    if (this.autoFit) this.fit()
    else this.canvas.requestRenderAll()
    this.notify()
  }

  fit() {
    const W = this.canvas.getWidth()
    const H = this.canvas.getHeight()
    const z = Math.max(0.02, Math.min((W - 96) / this.doc.width, (H - 150) / this.doc.height))
    this.zoom = z
    this.canvas.setViewportTransform([
      z,
      0,
      0,
      z,
      (W - this.doc.width * z) / 2,
      Math.max(40, (H - 60 - this.doc.height * z) / 2),
    ])
    this.autoFit = true
    this.canvas.requestRenderAll()
    this.notify()
  }

  setZoom(z: number, at?: Point) {
    const nz = Math.min(5, Math.max(0.05, z))
    const p = at ?? new Point(this.canvas.getWidth() / 2, this.canvas.getHeight() / 2)
    this.canvas.zoomToPoint(p, nz)
    this.zoom = nz
    this.autoFit = false
    this.queueNotify()
  }

  private onWheel(opt: TPointerEventInfo<WheelEvent>) {
    const ev = opt.e
    ev.preventDefault()
    ev.stopPropagation()
    if (ev.ctrlKey || ev.metaKey) {
      this.setZoom(this.zoom * Math.pow(0.9985, ev.deltaY), opt.viewportPoint)
    } else {
      const dx = ev.shiftKey ? ev.deltaY : ev.deltaX
      const dy = ev.shiftKey ? 0 : ev.deltaY
      this.canvas.relativePan(new Point(-dx, -dy))
      this.autoFit = false
      this.queueNotify()
    }
  }

  private onMouseDown(opt: TPointerEventInfo<TPointerEvent>) {
    const ev = opt.e as MouseEvent
    if (this.spaceDown || ev.button === 1) {
      this.panFrom = opt.viewportPoint
      this.canvas.discardActiveObject()
      this.canvas.selection = false
      this.canvas.setCursor('grabbing')
      const restore = () => {
        this.canvas.selection = true
        window.removeEventListener('mouseup', restore)
      }
      window.addEventListener('mouseup', restore)
      return
    }
    if (ev.button === 2) {
      const t = opt.target
      if (t) {
        const active = this.canvas.getActiveObjects()
        if (!active.includes(t) && this.canvas.getActiveObject() !== t) {
          this.canvas.setActiveObject(t)
          this.canvas.requestRenderAll()
        }
      } else {
        this.canvas.discardActiveObject()
        this.canvas.requestRenderAll()
      }
      this.onContextMenu?.(ev.clientX, ev.clientY)
    }
  }

  /** Converts browser client coordinates to design (page) coordinates. */
  clientToScene(x: number, y: number): Point {
    const r = this.canvas.upperCanvasEl.getBoundingClientRect()
    const p = new Point(x - r.left, y - r.top)
    return p.transform(util.invertTransform(this.canvas.viewportTransform))
  }

  /** Page rectangle in host-relative screen pixels. */
  pageScreenRect(): ScreenRect {
    const v = this.canvas.viewportTransform
    return { left: v[4], top: v[5], width: this.doc.width * v[0], height: this.doc.height * v[3] }
  }

  /** Selection bounding box in host-relative screen pixels. */
  selectionScreenRect(): ScreenRect | null {
    const a = this.canvas.getActiveObject()
    if (!a) return null
    const b = a.getBoundingRect()
    const v = this.canvas.viewportTransform
    return { left: b.left * v[0] + v[4], top: b.top * v[3] + v[5], width: b.width * v[0], height: b.height * v[3] }
  }

  // ---------- selection ----------

  private onSelection() {
    const a = this.canvas.getActiveObject()
    if (a) styleControls(a)
    if (a instanceof ActiveSelection) {
      // Multi-selections can't be resized from the sides (matches the single-object feel).
      a.setControlsVisibility({ mt: false, mb: false, ml: false, mr: false })
    }
    this.notify()
  }

  get active(): EObj | undefined {
    return this.canvas.getActiveObject() as EObj | undefined
  }

  get kind(): SelKind {
    return kindOf(this.canvas.getActiveObject())
  }

  select(obj: FabricObject | FabricObject[] | null) {
    const c = this.canvas
    c.discardActiveObject()
    if (Array.isArray(obj)) {
      const list = obj.filter((o) => o.visible !== false)
      if (list.length === 1) c.setActiveObject(list[0])
      else if (list.length > 1) c.setActiveObject(new ActiveSelection(list, { canvas: c }))
    } else if (obj) {
      c.setActiveObject(obj)
    }
    c.requestRenderAll()
    this.notify()
  }

  selectAll() {
    this.select(this.canvas.getObjects().filter((o) => o.visible !== false))
  }

  /** Objects the user has selected (children of a multi-selection, or the single object). */
  selected(): EObj[] {
    return this.canvas.getActiveObjects() as EObj[]
  }

  // ---------- adding things ----------

  private center() {
    return new Point(this.doc.width / 2, this.doc.height / 2)
  }

  private place(obj: FabricObject, at?: Point, select = true) {
    const p = at ?? this.center()
    obj.set({ left: p.x, top: p.y })
    this.canvas.add(obj)
    obj.setCoords()
    if (select) this.select(obj)
  }

  async addText(preset: 'heading' | 'subheading' | 'body', at?: Point, text?: string) {
    const base = Math.min(this.doc.width, this.doc.height * 1.4)
    const cfg = {
      heading: { size: base * 0.072, weight: 'bold', text: 'Add a heading' },
      subheading: { size: base * 0.045, weight: '600', text: 'Add a subheading' },
      body: { size: base * 0.026, weight: 'normal', text: 'Add a little bit of body text' },
    }[preset]
    await ensureFont(DEFAULT_FONT, cfg.weight === 'bold' ? 700 : cfg.weight)
    const t = new Textbox(text ?? cfg.text, {
      fontFamily: DEFAULT_FONT,
      fontSize: Math.round(cfg.size),
      fontWeight: cfg.weight,
      fill: '#000000',
      textAlign: 'center',
      lineHeight: 1.25,
      width: 10,
      splitByGrapheme: false,
      eAutoW: true,
      ename: preset === 'heading' ? 'Heading' : preset === 'subheading' ? 'Subheading' : 'Body text',
    })
    this.fitTextWidth(t)
    this.place(t, at)
    t.enterEditing()
    t.selectAll()
    this.canvas.requestRenderAll()
    return t
  }

  /** Grows an auto-width text box to fit its longest line, up to the page width. */
  fitTextWidth(t: Textbox) {
    const et = e(t)
    if (!(t instanceof Textbox) || !et.eAutoW) return
    const oldW = t.width
    t.set({ width: 100000 })
    t.initDimensions()
    const w = Math.min(Math.ceil(t.calcTextWidth()) + 2, this.doc.width * 0.96)
    t.set({ width: Math.max(20, w) })
    t.initDimensions()
    // Keep the anchored edge still for left/right aligned text.
    const dw = (t.width - oldW) / 2
    if (oldW > 10 && dw) {
      const rad = util.degreesToRadians(t.angle)
      const sign = t.textAlign === 'left' || t.textAlign === 'justify' ? 1 : t.textAlign === 'right' ? -1 : 0
      t.set({ left: t.left + sign * dw * Math.cos(rad), top: t.top + sign * dw * Math.sin(rad) })
    }
    t.setCoords()
  }

  addShape(id: string, at?: Point) {
    const size = Math.round(Math.min(this.doc.width, this.doc.height) * 0.3)
    const s = createShape(id, 0, 0, size)
    e(s).ename = id === 'square' ? 'Square' : id.charAt(0).toUpperCase() + id.slice(1).replace(/-/g, ' ')
    this.place(s, at)
  }

  addLine(settings: Omit<LineSettings, 'length'>, at?: Point) {
    const length = Math.round(this.doc.width * 0.35)
    const p = at ?? this.center()
    const l = createLine({ ...settings, length }, {
      left: p.x,
      top: p.y,
      strokeWidth: Math.max(3, Math.round(this.doc.width / 250)),
    })
    e(l).ename = settings.arrowEnd ? 'Arrow' : 'Line'
    this.canvas.add(l)
    this.select(l)
  }

  async addImage(assetId: string, url: string, at?: Point, fill = false) {
    const img = await FabricImage.fromURL(url)
    const w = img.width || 1
    const h = img.height || 1
    const s = fill
      ? Math.max(this.doc.width / w, this.doc.height / h)
      : Math.min((this.doc.width * 0.6) / w, (this.doc.height * 0.6) / h)
    img.set({ scaleX: s, scaleY: s })
    const ei = e(img)
    ei.eAsset = assetId
    ei.ename = 'Image'
    this.place(img, at)
    return img
  }

  // ---------- modifying ----------

  /** Bakes scaling into real dimensions where that keeps things crisp (text, rects, lines). */
  private normalize(o: FabricObject, action?: string) {
    const eo = e(o)
    if (o instanceof Textbox) {
      if (action === 'resizing') eo.eAutoW = false
      if (o.scaleX !== 1 || o.scaleY !== 1) {
        const s = o.scaleX
        o.set({
          fontSize: Math.round(o.fontSize * s * 10) / 10,
          width: o.width * s,
          scaleX: 1,
          scaleY: 1,
        })
        if (eo.eFx && eo.eFx !== 'none') applyTextEffect(o, eo.eFx)
        o.initDimensions()
        o.setCoords()
      }
    } else if (o instanceof Rect && !(o instanceof FabricImage)) {
      if (o.scaleX !== 1 || o.scaleY !== 1) {
        o.set({ width: o.width * o.scaleX, height: o.height * o.scaleY, scaleX: 1, scaleY: 1 })
        o.setCoords()
      }
    } else if (o instanceof Ellipse) {
      if (o.scaleX !== 1 || o.scaleY !== 1) {
        o.set({ rx: o.rx * o.scaleX, ry: o.ry * o.scaleY, scaleX: 1, scaleY: 1 })
        o.setCoords()
      }
    } else if (eo.eLine && o.scaleX !== 1) {
      this.rebuildLine(o, { length: eo.eLine.length * o.scaleX }, false)
    } else if (o instanceof FabricImage && eo.eRadius) {
      this.applyRadius(o)
    }
  }

  private onModified(target: FabricObject, action?: string) {
    this.loading++
    if (target instanceof ActiveSelection) {
      // Children keep their own transforms; nothing to bake.
    } else {
      this.normalize(target, action)
    }
    this.loading--
    this.guides = { v: [], h: [] }
    this.changed()
    this.notify()
  }

  /** Sets properties on each selected object (or the given ones) as one undo step. */
  update(props: Record<string, unknown>, targets: EObj[] = this.selected()) {
    this.batch(() => {
      for (const o of targets) {
        o.set(props)
        if (o instanceof Textbox) {
          o.initDimensions()
          this.fitTextWidth(o)
        }
        o.setCoords()
      }
    })
    this.canvas.getActiveObject()?.setCoords()
    this.canvas.requestRenderAll()
  }

  /** Text-specific: applies to the selected characters while editing, else the whole box. */
  updateText(props: Record<string, unknown>) {
    const a = this.canvas.getActiveObject()
    if (a instanceof Textbox && a.isEditing && a.selectionStart !== a.selectionEnd) {
      a.setSelectionStyles(props)
      a.initDimensions()
      this.canvas.requestRenderAll()
      this.changed()
      return
    }
    const texts = this.selected().filter((o) => o instanceof Textbox) as (Textbox & EObj)[]
    this.batch(() => {
      for (const t of texts) {
        // Whole-box styling wins over earlier per-character styles of the same property.
        if (t.styles && Object.keys(t.styles).length) t.removeStyle(Object.keys(props)[0] as never)
        t.set(props)
        if ('fontSize' in props && t.eFx && t.eFx !== 'none') applyTextEffect(t, t.eFx)
        t.initDimensions()
        this.fitTextWidth(t)
        t.setCoords()
      }
    })
    this.canvas.requestRenderAll()
  }

  async setFont(family: string) {
    const texts = this.selected().filter((o) => o instanceof Textbox) as Textbox[]
    await Promise.all([ensureFont(family, 400), ensureFont(family, 700)])
    this.updateText({ fontFamily: family })
    texts.forEach((t) => t.initDimensions())
    this.canvas.requestRenderAll()
  }

  getTextColor(t: Textbox) {
    return textColor(t as EObj & Textbox)
  }

  setTextColorAll(color: string) {
    const a = this.canvas.getActiveObject()
    if (a instanceof Textbox && a.isEditing && a.selectionStart !== a.selectionEnd) {
      this.updateText({ fill: color })
      return
    }
    this.batch(() => {
      for (const o of this.selected()) if (o instanceof Textbox) setTextColor(o as Textbox & EObj, color)
    })
    this.canvas.requestRenderAll()
  }

  setTextEffect(fx: TextEffectId, color?: string) {
    this.batch(() => {
      for (const o of this.selected()) if (o instanceof Textbox) applyTextEffect(o as Textbox & EObj, fx, color)
    })
    this.canvas.requestRenderAll()
  }

  rebuildLine(o: FabricObject, patch: Partial<LineSettings>, select = true, props: Record<string, unknown> = {}) {
    const eo = e(o)
    if (!eo.eLine) return
    const settings = { ...eo.eLine, ...patch }
    const c = o.getCenterPoint()
    const n = createLine(settings, {
      left: c.x,
      top: c.y,
      angle: o.angle,
      stroke: (props.stroke as string) ?? (o.stroke as string),
      strokeWidth: (props.strokeWidth as number) ?? o.strokeWidth,
      opacity: (props.opacity as number) ?? o.opacity,
    })
    const en = e(n)
    en.eid = eo.eid
    en.ename = eo.ename
    const idx = this.canvas.getObjects().indexOf(o)
    this.loading++
    const wasActive = this.canvas.getActiveObject() === o
    this.canvas.remove(o)
    this.canvas.insertAt(idx, n)
    this.loading--
    if (select || wasActive) this.canvas.setActiveObject(n)
    this.canvas.requestRenderAll()
    this.changed()
  }

  setLineProps(patch: Partial<LineSettings>, props: Record<string, unknown> = {}) {
    for (const o of this.selected()) if (e(o).eLine) this.rebuildLine(o, patch, true, props)
  }

  setLocked(locked: boolean, targets: EObj[] = this.selected()) {
    this.batch(() => {
      for (const o of targets) {
        o.elocked = locked
        this.applyLock(o)
      }
    })
    this.canvas.requestRenderAll()
    this.notify()
  }

  private applyLock(o: EObj) {
    const l = !!o.elocked
    o.set({
      lockMovementX: l,
      lockMovementY: l,
      lockScalingX: l,
      lockScalingY: l || !!o.eLine,
      lockRotation: l,
      hasControls: !l,
    })
    if (o instanceof Textbox) o.editable = !l
  }

  setVisible(o: EObj, visible: boolean) {
    this.batch(() => o.set({ visible }))
    if (!visible && this.canvas.getActiveObjects().includes(o)) this.canvas.discardActiveObject()
    this.canvas.requestRenderAll()
  }

  rename(o: EObj, name: string) {
    o.ename = name
    this.changed()
  }

  deleteSelected() {
    const list = this.selected().filter((o) => !o.elocked)
    if (!list.length) return
    this.batch(() => {
      this.canvas.discardActiveObject()
      this.canvas.remove(...list)
    })
    this.canvas.requestRenderAll()
  }

  // ---------- clipboard ----------

  private serializeSelected(): Obj[] {
    const objs = this.canvas.getObjects()
    const sel = new Set<FabricObject>(this.selected())
    const all = this.serialize()
    return objs.map((o, i) => (sel.has(o) ? all[i] : null)).filter(Boolean) as Obj[]
  }

  copy() {
    const objects = this.serializeSelected()
    if (!objects.length) return false
    clipboard = { objects, pageId: this.page.id, pastes: 0 }
    return true
  }

  cut() {
    if (this.copy()) this.deleteSelected()
  }

  get hasClipboard() {
    return !!clipboard
  }

  async paste() {
    if (!clipboard) return
    clipboard.pastes++
    const offset = clipboard.pageId === this.page.id ? 24 * clipboard.pastes : 0
    await this.insertSerialized(clipboard.objects, offset)
  }

  async duplicate() {
    const objects = this.serializeSelected()
    if (objects.length) await this.insertSerialized(objects, 24)
  }

  private async insertSerialized(objects: Obj[], offset: number) {
    const objs = await enliven(objects.map((o) => ({ ...o, eid: uid(), elocked: false })))
    this.batch(() => {
      for (const o of objs) {
        o.set({ left: (o.left ?? 0) + offset, top: (o.top ?? 0) + offset })
        this.canvas.add(o)
        o.setCoords()
      }
    })
    this.select(objs)
  }

  // ---------- arrange ----------

  order(dir: 'forward' | 'backward' | 'front' | 'back') {
    const c = this.canvas
    const list = [...this.selected()]
    const objs = c.getObjects()
    list.sort((a, b) => objs.indexOf(a) - objs.indexOf(b))
    if (dir === 'forward' || dir === 'front') list.reverse()
    this.batch(() => {
      for (const o of list) {
        if (dir === 'forward') c.bringObjectForward(o)
        else if (dir === 'backward') c.sendObjectBackwards(o)
        else if (dir === 'front') c.bringObjectToFront(o)
        else c.sendObjectToBack(o)
      }
    })
    c.requestRenderAll()
    this.notify()
  }

  moveLayer(o: FabricObject, toIndex: number) {
    this.batch(() => this.canvas.moveObjectTo(o, toIndex))
    this.canvas.requestRenderAll()
    this.notify()
  }

  /** Aligns a single element to the page, or several elements to each other. */
  align(dir: 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom') {
    const c = this.canvas
    const a = c.getActiveObject()
    if (!a) return
    const move = (o: FabricObject, bounds: { left: number; top: number; width: number; height: number }) => {
      const b = o.getBoundingRect()
      let dx = 0
      let dy = 0
      if (dir === 'left') dx = bounds.left - b.left
      if (dir === 'center') dx = bounds.left + bounds.width / 2 - (b.left + b.width / 2)
      if (dir === 'right') dx = bounds.left + bounds.width - (b.left + b.width)
      if (dir === 'top') dy = bounds.top - b.top
      if (dir === 'middle') dy = bounds.top + bounds.height / 2 - (b.top + b.height / 2)
      if (dir === 'bottom') dy = bounds.top + bounds.height - (b.top + b.height)
      o.set({ left: o.left + dx, top: o.top + dy })
      o.setCoords()
    }
    this.batch(() => {
      if (a instanceof ActiveSelection) {
        const bounds = a.getBoundingRect()
        const list = a.getObjects()
        c.discardActiveObject()
        list.forEach((o) => move(o, bounds))
        c.setActiveObject(new ActiveSelection(list, { canvas: c }))
      } else {
        move(a, { left: 0, top: 0, width: this.doc.width, height: this.doc.height })
      }
    })
    c.requestRenderAll()
    this.notify()
  }

  /** Spaces three or more selected elements evenly. */
  distribute(axis: 'h' | 'v') {
    const c = this.canvas
    const a = c.getActiveObject()
    if (!(a instanceof ActiveSelection)) return
    const list = a.getObjects()
    if (list.length < 3) return
    c.discardActiveObject()
    this.batch(() => {
      const boxes = list.map((o) => ({ o, b: o.getBoundingRect() }))
      const key = axis === 'h' ? 'left' : 'top'
      const size = axis === 'h' ? 'width' : 'height'
      boxes.sort((x, y) => x.b[key] - y.b[key])
      const start = boxes[0].b[key]
      const end = boxes[boxes.length - 1].b[key] + boxes[boxes.length - 1].b[size]
      const total = boxes.reduce((s, x) => s + x.b[size], 0)
      const gap = (end - start - total) / (boxes.length - 1)
      let pos = start
      for (const { o, b } of boxes) {
        const d = pos - b[key]
        if (axis === 'h') o.set({ left: o.left + d })
        else o.set({ top: o.top + d })
        o.setCoords()
        pos += b[size] + gap
      }
    })
    c.setActiveObject(new ActiveSelection(list, { canvas: c }))
    c.requestRenderAll()
    this.notify()
  }

  group() {
    const c = this.canvas
    const a = c.getActiveObject()
    if (!(a instanceof ActiveSelection)) return
    const all = c.getObjects()
    const list = [...a.getObjects()].sort((x, y) => all.indexOf(x) - all.indexOf(y))
    const top = Math.max(...list.map((o) => all.indexOf(o)))
    this.batch(() => {
      c.discardActiveObject()
      c.remove(...list)
      const g = new Group(list)
      e(g).ename = 'Group'
      c.insertAt(Math.max(0, top - list.length + 1), g)
      c.setActiveObject(g)
    })
    c.requestRenderAll()
    this.notify()
  }

  ungroup() {
    const c = this.canvas
    const g = c.getActiveObject()
    if (!(g instanceof Group) || g instanceof ActiveSelection) return
    const m = g.calcTransformMatrix()
    const idx = c.getObjects().indexOf(g)
    let items: FabricObject[] = []
    this.batch(() => {
      c.discardActiveObject()
      items = g.removeAll()
      c.remove(g)
      items.forEach((o) => {
        util.addTransformToObject(o, m)
        o.setCoords()
      })
      c.insertAt(idx, ...items)
    })
    this.select(items)
  }

  nudge(dx: number, dy: number) {
    const a = this.canvas.getActiveObject()
    if (!a || e(a).elocked) return
    a.set({ left: a.left + dx, top: a.top + dy })
    a.setCoords()
    this.canvas.requestRenderAll()
    this.changed()
  }

  /** Position panel helpers: values are in design pixels, x/y are the unrotated top-left. */
  geometry() {
    const a = this.canvas.getActiveObject()
    if (!a) return null
    const w = a.getScaledWidth()
    const h = a.getScaledHeight()
    const c = a.getCenterPoint()
    return { x: c.x - w / 2, y: c.y - h / 2, width: w, height: h, angle: a.angle }
  }

  setGeometry(patch: Partial<{ x: number; y: number; width: number; height: number; angle: number }>, keepRatio = true) {
    const a = this.canvas.getActiveObject()
    if (!a) return
    const g = this.geometry()!
    if (patch.width !== undefined && patch.width > 0) {
      const r = patch.width / g.width
      if (a instanceof Textbox) a.set({ width: a.width * r })
      else a.set({ scaleX: a.scaleX * r, ...(keepRatio ? { scaleY: a.scaleY * r } : {}) })
    }
    if (patch.height !== undefined && patch.height > 0 && !(a instanceof Textbox)) {
      const r = patch.height / g.height
      a.set({ scaleY: a.scaleY * r, ...(keepRatio && patch.width === undefined ? { scaleX: a.scaleX * r } : {}) })
    }
    if (patch.angle !== undefined) a.rotate(((patch.angle % 360) + 360) % 360)
    const ng = this.geometry()!
    const x = patch.x ?? g.x
    const y = patch.y ?? g.y
    a.setPositionByOrigin(new Point(x + ng.width / 2, y + ng.height / 2), 'center', 'center')
    a.setCoords()
    this.loading++
    this.normalize(a)
    this.loading--
    this.canvas.requestRenderAll()
    this.changed()
  }

  // ---------- images ----------

  applyRadius(img: FabricImage) {
    const r = e(img).eRadius ?? 0
    if (!r) {
      img.clipPath = undefined
    } else {
      img.clipPath = new Rect({
        width: img.width,
        height: img.height,
        rx: r / img.scaleX,
        ry: r / img.scaleY,
        left: 0,
        top: 0,
        originX: 'center',
        originY: 'center',
      })
    }
    img.dirty = true
  }

  setImageRadius(r: number) {
    this.batch(() => {
      for (const o of this.selected()) {
        if (o instanceof FabricImage) {
          e(o).eRadius = r
          this.applyRadius(o)
        }
      }
    })
    this.canvas.requestRenderAll()
  }

  setImageLook(adjust?: Record<string, number>, filterId?: string) {
    this.batch(() => {
      for (const o of this.selected()) {
        if (o instanceof FabricImage) applyImageLook(o as never, adjust, filterId as never)
      }
    })
    this.canvas.requestRenderAll()
  }

  crop(img: FabricImage, rect: { x: number; y: number; width: number; height: number }) {
    const c = img.getCenterPoint()
    const oldLeft = img.cropX
    const oldTop = img.cropY
    const ow = img.width
    const oh = img.height
    img.set({ cropX: rect.x, cropY: rect.y, width: rect.width, height: rect.height })
    // Keep the visible crop region where it was on the page.
    const dxLocal = rect.x - oldLeft + (rect.width - ow) / 2
    const dyLocal = rect.y - oldTop + (rect.height - oh) / 2
    const rad = util.degreesToRadians(img.angle)
    const sx = dxLocal * img.scaleX * (img.flipX ? -1 : 1)
    const sy = dyLocal * img.scaleY * (img.flipY ? -1 : 1)
    img.setPositionByOrigin(
      new Point(c.x + sx * Math.cos(rad) - sy * Math.sin(rad), c.y + sx * Math.sin(rad) + sy * Math.cos(rad)),
      'center',
      'center',
    )
    this.applyRadius(img)
    img.setCoords()
    this.canvas.requestRenderAll()
    this.changed()
  }

  private async swapImageSource(img: FabricImage, assetId: string, url: string) {
    const { cropX, cropY, width, height } = img
    await img.setSrc(url)
    img.set({ cropX, cropY, width, height })
    if (img.filters?.length) img.applyFilters()
    this.applyRadius(img)
    e(img).eAsset = assetId
    img.setCoords()
    this.canvas.requestRenderAll()
    this.changed()
  }

  async removeBackground(img: FabricImage, onProgress?: (p: BgProgress) => void) {
    const ei = e(img)
    let blob = ei.eAsset ? await getAssetBlob(ei.eAsset) : undefined
    if (!blob) blob = await (await fetch(img.getSrc())).blob()
    const out = await removeImageBackground(blob, onProgress)
    const { meta, url } = await putAsset(out, 'cut-out.png', 'generated')
    const original = ei.eAsset
    await this.swapImageSource(img, meta.id, url)
    ei.eOrigAsset = ei.eOrigAsset ?? original
    this.changed()
    this.notify()
  }

  async restoreBackground(img: FabricImage) {
    const ei = e(img)
    if (!ei.eOrigAsset) return
    const url = await getAssetUrl(ei.eOrigAsset)
    if (!url) return
    await this.swapImageSource(img, ei.eOrigAsset, url)
    ei.eOrigAsset = undefined
    this.changed()
    this.notify()
  }

  /** Puts an image behind everything, covering the whole page. */
  setImageAsBackground(img: FabricImage) {
    const s = Math.max(this.doc.width / img.width, this.doc.height / img.height)
    this.batch(() => {
      img.set({ scaleX: s, scaleY: s, angle: 0, left: this.doc.width / 2, top: this.doc.height / 2 })
      this.canvas.sendObjectToBack(img)
      e(img).elocked = true
      this.applyLock(img)
      img.setCoords()
    })
    this.canvas.discardActiveObject()
    this.canvas.requestRenderAll()
    this.notify()
  }

  // ---------- drawing ----------

  setDraw(patch: Partial<Editor['draw']>) {
    this.draw = { ...this.draw, ...patch }
    const c = this.canvas
    const { mode, color, size } = this.draw
    if (mode === 'off') {
      c.isDrawingMode = false
    } else {
      c.discardActiveObject()
      const brush = new PencilBrush(c)
      const width = mode === 'marker' ? size * 2 : mode === 'highlighter' ? size * 3 : size
      brush.width = width / 1
      brush.color = mode === 'highlighter' ? hexToRgba(color, 0.4) : color
      brush.strokeLineCap = mode === 'highlighter' ? 'square' : 'round'
      brush.decimate = 2
      c.freeDrawingBrush = brush
      c.isDrawingMode = true
    }
    c.requestRenderAll()
    this.notify()
  }

  // ---------- snapping ----------

  private snap(target: FabricObject) {
    if (!target || e(target).elocked) return
    const z = this.zoom
    const th = 6 / z
    const b = target.getBoundingRect()
    const W = this.doc.width
    const H = this.doc.height
    const tx = [0, W / 2, W]
    const ty = [0, H / 2, H]
    const skip = new Set<FabricObject>(target instanceof ActiveSelection ? target.getObjects() : [target])
    for (const o of this.canvas.getObjects()) {
      if (skip.has(o) || o.visible === false) continue
      const ob = o.getBoundingRect()
      tx.push(ob.left, ob.left + ob.width / 2, ob.left + ob.width)
      ty.push(ob.top, ob.top + ob.height / 2, ob.top + ob.height)
    }
    const xs = [b.left, b.left + b.width / 2, b.left + b.width]
    const ys = [b.top, b.top + b.height / 2, b.top + b.height]
    const best = (src: number[], targets: number[]) => {
      let d = Infinity
      for (const s of src) for (const t of targets) if (Math.abs(t - s) < Math.abs(d) && Math.abs(t - s) <= th) d = t - s
      return d
    }
    const dx = best(xs, tx)
    const dy = best(ys, ty)
    const v: number[] = []
    const h: number[] = []
    if (dx !== Infinity) {
      target.set({ left: target.left + dx })
      const nx = xs.map((x) => x + dx)
      for (const t of tx) if (nx.some((x) => Math.abs(x - t) < 0.5)) v.push(t)
    }
    if (dy !== Infinity) {
      target.set({ top: target.top + dy })
      const ny = ys.map((y) => y + dy)
      for (const t of ty) if (ny.some((y) => Math.abs(y - t) < 0.5)) h.push(t)
    }
    target.setCoords()
    this.guides = { v: [...new Set(v)], h: [...new Set(h)] }
  }

  // ---------- keyboard ----------

  private onKeyDown = (ev: KeyboardEvent) => {
    if (this.disposed) return
    const c = this.canvas
    const a = c.getActiveObject()
    const editingText = a instanceof IText && a.isEditing
    if (editingText) {
      if (ev.key === 'Escape') {
        a.exitEditing()
        c.setActiveObject(a)
        c.requestRenderAll()
        this.notify()
      }
      return
    }
    if (isTyping(ev.target)) return
    const mod = ev.ctrlKey || ev.metaKey
    const k = ev.key.toLowerCase()

    if (ev.key === ' ' && !this.spaceDown) {
      this.spaceDown = true
      c.defaultCursor = 'grab'
      c.setCursor('grab')
      ev.preventDefault()
      return
    }
    if (mod && k === 'z') {
      ev.preventDefault()
      if (ev.shiftKey) void this.redo()
      else void this.undo()
      return
    }
    if (mod && k === 'y') {
      ev.preventDefault()
      void this.redo()
      return
    }
    if (mod && (k === '=' || k === '+')) {
      ev.preventDefault()
      this.setZoom(this.zoom * 1.25)
      return
    }
    if (mod && k === '-') {
      ev.preventDefault()
      this.setZoom(this.zoom / 1.25)
      return
    }
    if (mod && k === '0') {
      ev.preventDefault()
      this.fit()
      return
    }
    if (mod && k === 'a') {
      ev.preventDefault()
      this.selectAll()
      return
    }
    if (mod && k === 'c') {
      this.copy()
      return
    }
    if (mod && k === 'x') {
      ev.preventDefault()
      this.cut()
      return
    }
    if (mod && k === 'd') {
      ev.preventDefault()
      void this.duplicate()
      return
    }
    if (mod && k === 'g') {
      ev.preventDefault()
      if (ev.shiftKey) this.ungroup()
      else this.group()
      return
    }
    if (mod && ev.key === ']') {
      ev.preventDefault()
      this.order(ev.altKey || ev.shiftKey ? 'front' : 'forward')
      return
    }
    if (mod && ev.key === '[') {
      ev.preventDefault()
      this.order(ev.altKey || ev.shiftKey ? 'back' : 'backward')
      return
    }
    if (mod && ev.altKey && ev.shiftKey && k === 'l') {
      ev.preventDefault()
      const sel = this.selected()
      if (sel.length) this.setLocked(!sel.every((o) => o.elocked))
      return
    }
    if (a instanceof Textbox && mod && (k === 'b' || k === 'i' || k === 'u')) {
      ev.preventDefault()
      if (k === 'b') this.updateText({ fontWeight: isBold(a.fontWeight) ? 'normal' : 'bold' })
      if (k === 'i') this.updateText({ fontStyle: a.fontStyle === 'italic' ? 'normal' : 'italic' })
      if (k === 'u') this.updateText({ underline: !a.underline })
      return
    }
    if (ev.key === 'Delete' || ev.key === 'Backspace') {
      if (a) {
        ev.preventDefault()
        this.deleteSelected()
      }
      return
    }
    if (ev.key === 'Escape') {
      if (this.draw.mode !== 'off') this.setDraw({ mode: 'off' })
      c.discardActiveObject()
      c.requestRenderAll()
      this.notify()
      return
    }
    if (ev.key === 'Enter' && a instanceof Textbox && !e(a).elocked) {
      ev.preventDefault()
      a.enterEditing()
      a.selectAll()
      return
    }
    const arrows: Record<string, [number, number]> = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    }
    if (arrows[ev.key] && a) {
      ev.preventDefault()
      const step = ev.shiftKey ? 10 : 1
      this.nudge(arrows[ev.key][0] * step, arrows[ev.key][1] * step)
      return
    }
    if (!mod && !ev.altKey) {
      if (k === 't') void this.addText('body')
      else if (k === 'r') this.addShape('square')
      else if (k === 'c') this.addShape('circle')
      else if (k === 'l') this.addLine({ style: 'solid', arrowStart: false, arrowEnd: false })
    }
  }

  private onKeyUp = (ev: KeyboardEvent) => {
    if (ev.key === ' ') {
      this.spaceDown = false
      this.canvas.defaultCursor = 'default'
      this.canvas.setCursor('default')
    }
  }

  private onCopyEvent = (ev: ClipboardEvent) => {
    if (isTyping(ev.target)) return
    const a = this.canvas.getActiveObject()
    if (a instanceof IText && a.isEditing) return
    this.copy()
  }

  private onPaste = (ev: ClipboardEvent) => {
    if (this.disposed || isTyping(ev.target)) return
    const a = this.canvas.getActiveObject()
    if (a instanceof IText && a.isEditing) return
    const files = [...(ev.clipboardData?.files ?? [])].filter((f) => f.type.startsWith('image/'))
    if (files.length) {
      ev.preventDefault()
      this.onPasteFiles?.(files)
      return
    }
    const text = ev.clipboardData?.getData('text/plain')
    if (clipboard) {
      ev.preventDefault()
      void this.paste()
    } else if (text && text.trim()) {
      ev.preventDefault()
      void this.addText('body', undefined, text.trim()).then((t) => t.exitEditing())
    }
  }
}

export function kindOf(a: FabricObject | undefined | null): SelKind {
  if (!a) return 'none'
  if (a instanceof ActiveSelection) return 'multi'
  if (a instanceof Textbox) return 'text'
  if (a instanceof FabricImage) return 'image'
  if (e(a).eLine) return 'line'
  if (a instanceof Group) return 'group'
  if (a instanceof Path && !e(a).eShape) return 'drawing'
  return 'shape'
}

export function isBold(w: unknown) {
  return w === 'bold' || (typeof w === 'number' && w >= 600) || (typeof w === 'string' && Number(w) >= 600)
}

export function hexToRgba(hex: string, a: number) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex)
  if (!m) return hex
  const n = parseInt(m[1], 16)
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`
}

export { textColor }
