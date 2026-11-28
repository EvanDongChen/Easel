import { Shadow, filters } from 'fabric'
import type { FabricImage, Textbox } from 'fabric'

// ---------- text effects ----------

export const TEXT_EFFECTS = [
  { id: 'none', label: 'None' },
  { id: 'shadow', label: 'Shadow' },
  { id: 'lift', label: 'Lift' },
  { id: 'hollow', label: 'Hollow' },
  { id: 'splice', label: 'Splice' },
  { id: 'outline', label: 'Outline' },
  { id: 'echo', label: 'Echo' },
  { id: 'neon', label: 'Neon' },
  { id: 'background', label: 'Background' },
] as const
export type TextEffectId = (typeof TEXT_EFFECTS)[number]['id']

type FxText = Textbox & { eFx?: TextEffectId; eFxColor?: string; __fill?: string }

/** Applies a text effect. The text's own colour is kept in `fill` (or remembered for hollow). */
export function applyTextEffect(t: FxText, fx: TextEffectId, color?: string) {
  const size = t.fontSize ?? 40
  const prevFx = t.eFx ?? 'none'
  // Restore the real fill if the previous effect hid it.
  if (prevFx === 'hollow' || prevFx === 'splice') {
    t.set({ fill: (t.stroke as string) || '#000000' })
  }
  const base = (t.fill as string) || '#000000'
  t.set({
    shadow: null,
    stroke: null,
    strokeWidth: 0,
    paintFirst: 'fill',
    backgroundColor: '',
    padding: 0,
  })
  const c = color ?? t.eFxColor
  switch (fx) {
    case 'shadow':
      t.set({
        shadow: new Shadow({ color: c ?? 'rgba(0,0,0,0.4)', blur: size * 0.12, offsetX: size * 0.06, offsetY: size * 0.06 }),
      })
      break
    case 'lift':
      t.set({ shadow: new Shadow({ color: 'rgba(0,0,0,0.35)', blur: size * 0.35, offsetX: 0, offsetY: size * 0.08 }) })
      break
    case 'hollow':
      t.set({ stroke: base, strokeWidth: Math.max(1, size * 0.035), fill: 'transparent' })
      break
    case 'splice':
      t.set({
        stroke: base,
        strokeWidth: Math.max(1, size * 0.035),
        fill: 'transparent',
        shadow: new Shadow({ color: c ?? '#ffb800', blur: 0, offsetX: size * 0.07, offsetY: size * 0.07 }),
      })
      break
    case 'outline':
      t.set({ stroke: c ?? '#000000', strokeWidth: Math.max(1, size * 0.08), paintFirst: 'stroke' })
      break
    case 'echo':
      t.set({ shadow: new Shadow({ color: c ?? withAlpha(base, 0.45), blur: 0, offsetX: size * 0.08, offsetY: size * 0.08 }) })
      break
    case 'neon':
      t.set({ shadow: new Shadow({ color: c ?? base, blur: size * 0.45, offsetX: 0, offsetY: 0 }) })
      break
    case 'background':
      t.set({ backgroundColor: c ?? '#ffe14d', padding: size * 0.2 })
      break
  }
  t.eFx = fx
  t.eFxColor = color ?? t.eFxColor
  t.setCoords()
}

/** Text colour as the user sees it (hollow/splice keep it in the stroke). */
export function textColor(t: FxText): string {
  if (t.eFx === 'hollow' || t.eFx === 'splice') return (t.stroke as string) ?? '#000000'
  return (t.fill as string) ?? '#000000'
}

export function setTextColor(t: FxText, color: string) {
  if (t.eFx === 'hollow' || t.eFx === 'splice') t.set({ stroke: color })
  else t.set({ fill: color })
  if (t.eFx === 'neon' && !t.eFxColor) applyTextEffect(t, 'neon')
}

function withAlpha(hex: string, a: number) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex)
  if (!m) return `rgba(0,0,0,${a})`
  const n = parseInt(m[1], 16)
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`
}

// ---------- image adjustments & filters ----------

export interface Adjustments {
  brightness: number // -100..100
  contrast: number
  saturation: number
  vibrance: number
  hue: number // -180..180
  blur: number // 0..100
  noise: number // 0..100
  pixelate: number // 0..100
}

export const DEFAULT_ADJUST: Adjustments = {
  brightness: 0,
  contrast: 0,
  saturation: 0,
  vibrance: 0,
  hue: 0,
  blur: 0,
  noise: 0,
  pixelate: 0,
}

export const IMAGE_FILTERS = [
  { id: 'none', label: 'None' },
  { id: 'mono', label: 'Mono' },
  { id: 'noir', label: 'Noir' },
  { id: 'sepia', label: 'Sepia' },
  { id: 'vintage', label: 'Vintage' },
  { id: 'polaroid', label: 'Retro' },
  { id: 'kodachrome', label: 'Film' },
  { id: 'technicolor', label: 'Vivid' },
  { id: 'brownie', label: 'Cocoa' },
  { id: 'invert', label: 'Invert' },
] as const
export type FilterId = (typeof IMAGE_FILTERS)[number]['id']

type FxImage = FabricImage & { eAdjust?: Adjustments; eFilter?: FilterId }

function presetFilter(id: FilterId) {
  switch (id) {
    case 'mono':
      return new filters.Grayscale()
    case 'noir':
      return new filters.BlackWhite()
    case 'sepia':
      return new filters.Sepia()
    case 'vintage':
      return new filters.Vintage()
    case 'polaroid':
      return new filters.Polaroid()
    case 'kodachrome':
      return new filters.Kodachrome()
    case 'technicolor':
      return new filters.Technicolor()
    case 'brownie':
      return new filters.Brownie()
    case 'invert':
      return new filters.Invert()
    default:
      return null
  }
}

/** Rebuilds an image's filter stack from its adjustments + preset filter. */
export function applyImageLook(img: FxImage, adjust?: Partial<Adjustments>, filterId?: FilterId) {
  const a = { ...DEFAULT_ADJUST, ...img.eAdjust, ...adjust }
  const f = filterId ?? img.eFilter ?? 'none'
  const list = []
  const preset = presetFilter(f)
  if (preset) list.push(preset)
  if (a.brightness) list.push(new filters.Brightness({ brightness: a.brightness / 200 }))
  if (a.contrast) list.push(new filters.Contrast({ contrast: a.contrast / 150 }))
  if (a.saturation) list.push(new filters.Saturation({ saturation: a.saturation / 100 }))
  if (a.vibrance) list.push(new filters.Vibrance({ vibrance: a.vibrance / 100 }))
  if (a.hue) list.push(new filters.HueRotation({ rotation: a.hue / 180 }))
  if (a.blur) list.push(new filters.Blur({ blur: a.blur / 200 }))
  if (a.noise) list.push(new filters.Noise({ noise: a.noise * 3 }))
  if (a.pixelate) list.push(new filters.Pixelate({ blocksize: 1 + Math.round(a.pixelate / 4) }))
  img.filters = list
  img.applyFilters()
  img.eAdjust = a
  img.eFilter = f
}
