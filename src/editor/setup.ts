import { Control, FabricObject, InteractiveFabricObject, util } from 'fabric'
import type { TPointerEvent } from 'fabric'

export const ACCENT = '#5b5bf0'
export const WORKSPACE_BG = '#eceef3'

/** Properties Easel adds to Fabric objects; all are serialized with the design. */
export const CUSTOM_PROPS = [
  'eid', // stable id
  'ename', // layer name
  'elocked', // locked by user
  'eAsset', // asset id of the image source
  'eOrigAsset', // asset id before background removal
  'eRadius', // image corner radius (px, in object space)
  'eFx', // text effect id
  'eFxColor', // text effect colour
  'eAdjust', // image adjustments
  'eFilter', // image filter preset id
  'eLine', // line settings
  'eAutoW', // text box grows with its content until resized
  'eShape', // shape id
] as const

let done = false

export function setupFabric() {
  if (done) return
  done = true
  ;(FabricObject as unknown as { customProperties: string[] }).customProperties = [...CUSTOM_PROPS]

  Object.assign(InteractiveFabricObject.ownDefaults, {
    borderColor: ACCENT,
    borderScaleFactor: 2,
    cornerColor: '#ffffff',
    cornerStrokeColor: '#c9ccd6',
    cornerStyle: 'circle',
    cornerSize: 13,
    touchCornerSize: 28,
    transparentCorners: false,
    padding: 0,
    borderOpacityWhenMoving: 1,
  })
}

// ---------- control rendering ----------

function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

function withHandleShadow(ctx: CanvasRenderingContext2D, draw: () => void) {
  ctx.save()
  ctx.shadowColor = 'rgba(15, 18, 40, 0.25)'
  ctx.shadowBlur = 4
  ctx.shadowOffsetY = 1
  draw()
  ctx.restore()
}

function renderCorner(ctx: CanvasRenderingContext2D, left: number, top: number) {
  withHandleShadow(ctx, () => {
    ctx.beginPath()
    ctx.arc(left, top, 6.5, 0, Math.PI * 2)
    ctx.fillStyle = '#fff'
    ctx.fill()
  })
  ctx.beginPath()
  ctx.arc(left, top, 6.5, 0, Math.PI * 2)
  ctx.strokeStyle = '#c9ccd6'
  ctx.lineWidth = 1
  ctx.stroke()
}

function pillRenderer(vertical: boolean) {
  return function (
    this: Control,
    ctx: CanvasRenderingContext2D,
    left: number,
    top: number,
    _style: unknown,
    obj: InteractiveFabricObject,
  ) {
    const w = vertical ? 7 : 22
    const h = vertical ? 22 : 7
    ctx.save()
    ctx.translate(left, top)
    ctx.rotate(util.degreesToRadians(obj.getTotalAngle()))
    withHandleShadow(ctx, () => {
      roundRectPath(ctx, -w / 2, -h / 2, w, h, 3.5)
      ctx.fillStyle = '#fff'
      ctx.fill()
    })
    roundRectPath(ctx, -w / 2, -h / 2, w, h, 3.5)
    ctx.strokeStyle = '#c9ccd6'
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.restore()
  }
}

function renderRotate(ctx: CanvasRenderingContext2D, left: number, top: number) {
  withHandleShadow(ctx, () => {
    ctx.beginPath()
    ctx.arc(left, top, 12, 0, Math.PI * 2)
    ctx.fillStyle = '#fff'
    ctx.fill()
  })
  ctx.beginPath()
  ctx.arc(left, top, 12, 0, Math.PI * 2)
  ctx.strokeStyle = '#d5d8e0'
  ctx.lineWidth = 1
  ctx.stroke()
  // circular arrow glyph
  ctx.save()
  ctx.strokeStyle = '#2a2d3a'
  ctx.lineWidth = 1.6
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.arc(left, top, 5.5, -Math.PI * 0.15, Math.PI * 1.45)
  ctx.stroke()
  const a = -Math.PI * 0.15
  const ex = left + 5.5 * Math.cos(a)
  const ey = top + 5.5 * Math.sin(a)
  ctx.beginPath()
  ctx.moveTo(ex - 3.2, ey - 0.6)
  ctx.lineTo(ex + 0.4, ey + 0.2)
  ctx.lineTo(ex + 0.6, ey - 3.4)
  ctx.stroke()
  ctx.restore()
}

const cornerKeys = ['tl', 'tr', 'bl', 'br']

/** Gives an object Easel's handles: round corners, pill sides, rotate handle underneath. */
export function styleControls(obj: InteractiveFabricObject) {
  const c = obj.controls as Record<string, Control>
  if (!c || (obj as unknown as { __eStyled?: boolean }).__eStyled) return
  ;(obj as unknown as { __eStyled?: boolean }).__eStyled = true
  for (const k of cornerKeys) if (c[k]) c[k].render = renderCorner as Control['render']
  if (c.ml) c.ml.render = pillRenderer(true) as Control['render']
  if (c.mr) c.mr.render = pillRenderer(true) as Control['render']
  if (c.mt) c.mt.render = pillRenderer(false) as Control['render']
  if (c.mb) c.mb.render = pillRenderer(false) as Control['render']
  if (c.mtr) {
    Object.assign(c.mtr, {
      x: 0,
      y: 0.5,
      offsetY: 34,
      withConnection: false,
      sizeX: 26,
      sizeY: 26,
      cursorStyle: 'grab',
    })
    c.mtr.render = renderRotate as Control['render']
    c.mtr.cursorStyleHandler = (_e: TPointerEvent) => 'grab'
  }
  // Text boxes are resized from the sides and corners only (height follows the text).
  if (obj.type === 'textbox') {
    if (c.mt) c.mt.visible = false
    if (c.mb) c.mb.visible = false
  }
  // Photos keep their proportions; cropping happens in the Crop tool.
  if (obj.type === 'image') {
    for (const k of ['ml', 'mr', 'mt', 'mb']) if (c[k]) c[k].visible = false
  }
  // Lines only have end handles.
  if ((obj as unknown as { eLine?: unknown }).eLine) {
    for (const k of [...cornerKeys, 'mt', 'mb']) if (c[k]) c[k].visible = false
  }
}
