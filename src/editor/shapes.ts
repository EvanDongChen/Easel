import { Ellipse, Path, Polygon, Rect } from 'fabric'
import type { FabricObject } from 'fabric'

export interface ShapeDef {
  id: string
  label: string
  /** SVG path in a 100×100 box, used for both the panel preview and the canvas object. */
  preview: string
}

const regular = (n: number, rot = -90) =>
  Array.from({ length: n }, (_, i) => {
    const a = ((rot + (360 / n) * i) * Math.PI) / 180
    return { x: 50 + 50 * Math.cos(a), y: 50 + 50 * Math.sin(a) }
  })

const star = (points: number, inner: number) =>
  Array.from({ length: points * 2 }, (_, i) => {
    const r = i % 2 === 0 ? 50 : 50 * inner
    const a = ((-90 + (180 / points) * i) * Math.PI) / 180
    return { x: 50 + r * Math.cos(a), y: 50 + r * Math.sin(a) }
  })

const toPath = (pts: { x: number; y: number }[]) =>
  'M' + pts.map((p) => `${p.x.toFixed(2)} ${p.y.toFixed(2)}`).join(' L') + ' Z'

const POLYS: Record<string, { x: number; y: number }[]> = {
  triangle: [
    { x: 50, y: 0 },
    { x: 100, y: 100 },
    { x: 0, y: 100 },
  ],
  'triangle-down': [
    { x: 0, y: 0 },
    { x: 100, y: 0 },
    { x: 50, y: 100 },
  ],
  'triangle-right': [
    { x: 0, y: 0 },
    { x: 100, y: 100 },
    { x: 0, y: 100 },
  ],
  diamond: [
    { x: 50, y: 0 },
    { x: 100, y: 50 },
    { x: 50, y: 100 },
    { x: 0, y: 50 },
  ],
  parallelogram: [
    { x: 25, y: 0 },
    { x: 100, y: 0 },
    { x: 75, y: 100 },
    { x: 0, y: 100 },
  ],
  trapezoid: [
    { x: 22, y: 0 },
    { x: 78, y: 0 },
    { x: 100, y: 100 },
    { x: 0, y: 100 },
  ],
  pentagon: regular(5),
  hexagon: regular(6, 0),
  octagon: regular(8, 22.5),
  star: star(5, 0.45),
  'star-6': star(6, 0.55),
  burst: star(12, 0.75),
  cross: [
    { x: 33, y: 0 },
    { x: 67, y: 0 },
    { x: 67, y: 33 },
    { x: 100, y: 33 },
    { x: 100, y: 67 },
    { x: 67, y: 67 },
    { x: 67, y: 100 },
    { x: 33, y: 100 },
    { x: 33, y: 67 },
    { x: 0, y: 67 },
    { x: 0, y: 33 },
    { x: 33, y: 33 },
  ],
  'arrow-right': [
    { x: 0, y: 30 },
    { x: 60, y: 30 },
    { x: 60, y: 5 },
    { x: 100, y: 50 },
    { x: 60, y: 95 },
    { x: 60, y: 70 },
    { x: 0, y: 70 },
  ],
  'arrow-left': [
    { x: 100, y: 30 },
    { x: 40, y: 30 },
    { x: 40, y: 5 },
    { x: 0, y: 50 },
    { x: 40, y: 95 },
    { x: 40, y: 70 },
    { x: 100, y: 70 },
  ],
  chevron: [
    { x: 0, y: 0 },
    { x: 65, y: 0 },
    { x: 100, y: 50 },
    { x: 65, y: 100 },
    { x: 0, y: 100 },
    { x: 35, y: 50 },
  ],
}

const PATHS: Record<string, string> = {
  heart:
    'M50 92 C22 72 2 54 2 31 C2 14 15 3 30 3 C40 3 47 9 50 16 C53 9 60 3 70 3 C85 3 98 14 98 31 C98 54 78 72 50 92 Z',
  bubble:
    'M12 4 H88 Q98 4 98 14 V62 Q98 72 88 72 H40 L20 94 L24 72 H12 Q2 72 2 62 V14 Q2 4 12 4 Z',
  cloud:
    'M27 80 C12 80 3 70 3 58 C3 46 12 37 24 37 C26 22 38 12 52 12 C66 12 77 21 80 34 C91 35 99 45 99 57 C99 70 89 80 76 80 Z',
  moon: 'M62 4 C38 10 24 31 24 54 C24 78 42 96 66 96 C77 96 87 92 94 85 C86 88 80 89 74 89 C50 89 32 70 32 47 C32 28 44 12 62 4 Z',
  drop: 'M50 2 C50 2 86 44 86 66 C86 86 70 98 50 98 C30 98 14 86 14 66 C14 44 50 2 50 2 Z',
}

export const SHAPES: ShapeDef[] = [
  { id: 'square', label: 'Square', preview: 'M0 0 H100 V100 H0 Z' },
  {
    id: 'rounded',
    label: 'Rounded square',
    preview: 'M16 0 H84 Q100 0 100 16 V84 Q100 100 84 100 H16 Q0 100 0 84 V16 Q0 0 16 0 Z',
  },
  { id: 'circle', label: 'Circle', preview: 'M50 0 A50 50 0 1 1 49.99 0 Z' },
  ...Object.entries(POLYS).map(([id, pts]) => ({ id, label: id.replace(/-/g, ' '), preview: toPath(pts) })),
  ...Object.entries(PATHS).map(([id, d]) => ({ id, label: id, preview: d })),
]

export const DEFAULT_SHAPE_FILL = '#b8bec9'

/** Creates the Fabric object for a shape, `size` px wide, centred on (x, y). */
export function createShape(id: string, x: number, y: number, size: number): FabricObject {
  const common = {
    left: x,
    top: y,
    fill: DEFAULT_SHAPE_FILL,
    strokeUniform: true,
    strokeWidth: 0,
    stroke: '#1d1f2b',
    eShape: id,
  }
  if (id === 'square' || id === 'rounded') {
    return new Rect({
      ...common,
      width: size,
      height: size,
      rx: id === 'rounded' ? size * 0.16 : 0,
      ry: id === 'rounded' ? size * 0.16 : 0,
    })
  }
  if (id === 'circle') {
    return new Ellipse({ ...common, rx: size / 2, ry: size / 2 })
  }
  const scale = size / 100
  if (POLYS[id]) {
    return new Polygon(
      POLYS[id].map((p) => ({ x: p.x * scale, y: p.y * scale })),
      common,
    )
  }
  const d = PATHS[id] ?? PATHS.heart
  const p = new Path(d, common)
  p.scale(scale)
  return p
}

// ---------- lines ----------

export type LineStyle = 'solid' | 'dashed' | 'dotted'
export interface LineSettings {
  length: number
  style: LineStyle
  arrowStart: boolean
  arrowEnd: boolean
}

export const LINE_PRESETS: { id: string; label: string; settings: Omit<LineSettings, 'length'> }[] = [
  { id: 'solid', label: 'Line', settings: { style: 'solid', arrowStart: false, arrowEnd: false } },
  { id: 'dashed', label: 'Dashed line', settings: { style: 'dashed', arrowStart: false, arrowEnd: false } },
  { id: 'dotted', label: 'Dotted line', settings: { style: 'dotted', arrowStart: false, arrowEnd: false } },
  { id: 'arrow', label: 'Arrow', settings: { style: 'solid', arrowStart: false, arrowEnd: true } },
  { id: 'double-arrow', label: 'Double arrow', settings: { style: 'solid', arrowStart: true, arrowEnd: true } },
]

export function dashFor(style: LineStyle, w: number): number[] | undefined {
  if (style === 'dashed') return [w * 3, w * 2]
  if (style === 'dotted') return [0.01, w * 2]
  return undefined
}

/**
 * Lines are Paths whose geometry is rebuilt (not scaled) when resized,
 * so arrowheads and dashes keep their size.
 */
export function createLine(
  settings: LineSettings,
  opts: { left: number; top: number; angle?: number; stroke?: string; strokeWidth?: number; opacity?: number },
) {
  const w = opts.strokeWidth ?? 6
  const L = Math.max(2, settings.length)
  const head = Math.max(10, w * 3)
  let d = `M 0 0 L ${L} 0`
  if (settings.arrowEnd) d += ` M ${L - head} ${-head * 0.7} L ${L} 0 L ${L - head} ${head * 0.7}`
  if (settings.arrowStart) d += ` M ${head} ${-head * 0.7} L 0 0 L ${head} ${head * 0.7}`
  const path = new Path(d, {
    left: opts.left,
    top: opts.top,
    angle: opts.angle ?? 0,
    fill: '',
    stroke: opts.stroke ?? '#1d1f2b',
    strokeWidth: w,
    strokeLineCap: 'round',
    strokeLineJoin: 'round',
    strokeDashArray: dashFor(settings.style, w),
    opacity: opts.opacity ?? 1,
    lockScalingY: true,
    lockSkewingX: true,
    lockSkewingY: true,
    eLine: settings,
    objectCaching: false,
  })
  return path
}
