import { StaticCanvas, util } from 'fabric'
import type { FabricObject } from 'fabric'
import { jsPDF } from 'jspdf'
import { ensureFont } from '../lib/fonts'
import { getAssetUrl } from '../lib/storage'
import type { DesignDoc, PageData } from '../lib/types'

type Obj = Record<string, unknown>

/** Points every serialized image at a live URL for its stored asset (recursing into groups). */
export async function resolveAssets(objects: Obj[]): Promise<Obj[]> {
  const out: Obj[] = []
  for (const o of objects) {
    const copy: Obj = { ...o }
    if (typeof copy.eAsset === 'string') {
      const url = await getAssetUrl(copy.eAsset)
      if (url) copy.src = url
    }
    if (Array.isArray(copy.objects)) copy.objects = await resolveAssets(copy.objects as Obj[])
    out.push(copy)
  }
  return out
}

/** Loads every font used by the objects so text measures and renders correctly. */
export async function loadFontsFor(objects: Obj[]) {
  const jobs: Promise<void>[] = []
  const walk = (list: Obj[]) => {
    for (const o of list) {
      if (typeof o.fontFamily === 'string') {
        jobs.push(ensureFont(o.fontFamily, (o.fontWeight as string) ?? 400, o.fontStyle === 'italic'))
      }
      if (Array.isArray(o.objects)) walk(o.objects as Obj[])
    }
  }
  walk(objects)
  await Promise.all(jobs)
}

export async function enliven(objects: Obj[]): Promise<FabricObject[]> {
  const resolved = await resolveAssets(objects)
  await loadFontsFor(resolved)
  return util.enlivenObjects<FabricObject>(resolved)
}

/** Renders one page off-screen at `multiplier` × design size. */
export async function renderPage(
  doc: DesignDoc,
  page: PageData,
  multiplier = 1,
  transparent = false,
): Promise<HTMLCanvasElement> {
  const el = document.createElement('canvas')
  const sc = new StaticCanvas(el, {
    width: doc.width,
    height: doc.height,
    enableRetinaScaling: false,
    renderOnAddRemove: false,
  })
  if (!transparent) sc.backgroundColor = page.background
  const objs = await enliven(page.objects)
  objs.forEach((o) => sc.add(o))
  sc.renderAll()
  const out = sc.toCanvasElement(multiplier)
  await sc.dispose()
  return out
}

export async function pageThumb(doc: DesignDoc, page: PageData, max = 360): Promise<string> {
  const c = await renderPage(doc, page, max / Math.max(doc.width, doc.height))
  return c.toDataURL('image/jpeg', 0.82)
}

// ---------- downloads ----------

export type ExportFormat = 'png' | 'jpg' | 'pdf'

export interface ExportOptions {
  format: ExportFormat
  multiplier: number
  quality: number // 0..1 for jpg
  transparent: boolean // png only
  pages: number[] // page indexes
}

function safeName(name: string) {
  return name.replace(/[\\/:*?"<>|]+/g, '').trim() || 'design'
}

function triggerDownload(url: string, filename: string) {
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
}

function canvasToBlob(c: HTMLCanvasElement, type: string, quality?: number) {
  return new Promise<Blob>((resolve, reject) =>
    c.toBlob((b) => (b ? resolve(b) : reject(new Error('Export failed'))), type, quality),
  )
}

export async function exportDesign(doc: DesignDoc, opts: ExportOptions, onProgress?: (done: number, total: number) => void) {
  const name = safeName(doc.name)
  const pages = opts.pages.map((i) => doc.pages[i]).filter(Boolean)
  if (opts.format === 'pdf') {
    const pdf = new jsPDF({
      unit: 'px',
      format: [doc.width, doc.height],
      orientation: doc.width >= doc.height ? 'landscape' : 'portrait',
      hotfixes: ['px_scaling'],
      compress: true,
    })
    for (let i = 0; i < pages.length; i++) {
      if (i > 0) pdf.addPage([doc.width, doc.height], doc.width >= doc.height ? 'landscape' : 'portrait')
      const c = await renderPage(doc, pages[i], opts.multiplier, false)
      pdf.addImage(c.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, doc.width, doc.height)
      onProgress?.(i + 1, pages.length)
    }
    pdf.save(`${name}.pdf`)
    return
  }
  const type = opts.format === 'png' ? 'image/png' : 'image/jpeg'
  for (let i = 0; i < pages.length; i++) {
    const c = await renderPage(doc, pages[i], opts.multiplier, opts.format === 'png' && opts.transparent)
    const blob = await canvasToBlob(c, type, opts.format === 'jpg' ? opts.quality : undefined)
    const url = URL.createObjectURL(blob)
    const suffix = pages.length > 1 ? `-${opts.pages[i] + 1}` : ''
    triggerDownload(url, `${name}${suffix}.${opts.format}`)
    setTimeout(() => URL.revokeObjectURL(url), 5000)
    onProgress?.(i + 1, pages.length)
  }
}
