import { useRef } from 'react'
import { Eraser, RotateCcw, Sparkles, Undo2 } from 'lucide-react'
import { FabricImage } from 'fabric'
import type { EObj, Editor } from '../editor/Editor'
import { DEFAULT_ADJUST, IMAGE_FILTERS, type Adjustments, type FilterId } from '../editor/effects'
import { Slider, Spinner, toast } from '../components/ui'

const FILTER_CSS: Record<FilterId, string> = {
  none: 'none',
  mono: 'grayscale(1)',
  noir: 'grayscale(1) contrast(1.8)',
  sepia: 'sepia(1)',
  vintage: 'sepia(0.5) contrast(1.15) saturate(1.2) hue-rotate(-10deg)',
  polaroid: 'contrast(1.2) saturate(1.3) brightness(1.05)',
  kodachrome: 'contrast(1.25) saturate(1.4) hue-rotate(-5deg)',
  technicolor: 'saturate(1.8) contrast(1.15)',
  brownie: 'sepia(0.7) saturate(1.4) hue-rotate(-15deg)',
  invert: 'invert(1)',
}

const SLIDERS: { key: keyof Adjustments; label: string; min: number; max: number }[] = [
  { key: 'brightness', label: 'Brightness', min: -100, max: 100 },
  { key: 'contrast', label: 'Contrast', min: -100, max: 100 },
  { key: 'saturation', label: 'Saturation', min: -100, max: 100 },
  { key: 'vibrance', label: 'Vibrance', min: -100, max: 100 },
  { key: 'hue', label: 'Hue', min: -180, max: 180 },
  { key: 'blur', label: 'Blur', min: 0, max: 100 },
  { key: 'noise', label: 'Grain', min: 0, max: 100 },
  { key: 'pixelate', label: 'Pixelate', min: 0, max: 100 },
]

/** Shared state so a removal keeps running (and showing progress) if the panel closes. */
export const bgJob = { running: false, label: '', pct: 0 }

export function useRemoveBackground(editor: Editor) {
  return (img: FabricImage) => runRemoveBackground(editor, img)
}

export async function runRemoveBackground(editor: Editor, img: FabricImage) {
  {
    if (bgJob.running) return
    bgJob.running = true
    bgJob.label = 'Getting ready…'
    bgJob.pct = 0
    editor.notify()
    try {
      await editor.removeBackground(img, (p) => {
        bgJob.label = p.stage === 'download' ? 'Downloading the model (first time only)…' : 'Removing background…'
        bgJob.pct = p.pct
        editor.notify()
      })
      toast('Background removed')
    } catch (err) {
      console.error(err)
      toast('Background removal failed. Check your connection for the first run and try again.', 'error')
    } finally {
      bgJob.running = false
      editor.notify()
    }
  }
}

export function BgRemoveButton({ editor, img, block }: { editor: Editor; img: FabricImage; block?: boolean }) {
  const run = useRemoveBackground(editor)
  const restored = !!(img as EObj).eOrigAsset
  if (bgJob.running) {
    return (
      <div className={`bg-progress ${block ? 'is-block' : ''}`}>
        <Spinner />
        <div>
          <div className="small">{bgJob.label}</div>
          {bgJob.pct > 0 && bgJob.pct < 1 && (
            <div className="progress">
              <i style={{ width: `${Math.round(bgJob.pct * 100)}%` }} />
            </div>
          )}
        </div>
      </div>
    )
  }
  if (restored) {
    return (
      <button className={`btn ${block ? 'btn-block' : ''}`} onClick={() => void editor.restoreBackground(img)}>
        <Undo2 size={16} /> Restore background
      </button>
    )
  }
  return (
    <button className={`btn btn-primary ${block ? 'btn-block' : ''}`} onClick={() => void run(img)}>
      <Eraser size={16} /> Remove background
    </button>
  )
}

export function EditImagePanel({ editor }: { editor: Editor }) {
  const a = editor.active
  const raf = useRef(0)
  const pending = useRef<Partial<Adjustments>>({})
  if (!(a instanceof FabricImage)) return <p className="muted">Select an image to edit it.</p>
  const img = a as FabricImage & { eAdjust?: Adjustments; eFilter?: FilterId }
  const adjust = { ...DEFAULT_ADJUST, ...img.eAdjust }
  const filterId = img.eFilter ?? 'none'
  const src = img.getSrc()

  const setAdjust = (key: keyof Adjustments, v: number) => {
    // Filters run on the full image, so apply at most once per frame while dragging.
    pending.current[key] = v
    img.eAdjust = { ...adjust, ...pending.current }
    if (raf.current) return
    raf.current = requestAnimationFrame(() => {
      raf.current = 0
      editor.setImageLook(pending.current)
      pending.current = {}
    })
    editor.notify()
  }

  return (
    <div>
      <div className="panel-section">
        <div className="feature-card">
          <Sparkles size={18} />
          <div>
            <strong>Background remover</strong>
            <p className="muted small">Runs on your computer, free and unlimited.</p>
          </div>
        </div>
        <BgRemoveButton editor={editor} img={a} block />
      </div>
      <div className="panel-section">
        <div className="section-title">Filters</div>
        <div className="filter-grid">
          {IMAGE_FILTERS.map((f) => (
            <button key={f.id} className={`filter-tile ${filterId === f.id ? 'is-active' : ''}`} onClick={() => editor.setImageLook(undefined, f.id)}>
              <img src={src} alt="" style={{ filter: FILTER_CSS[f.id] }} draggable={false} />
              <span>{f.label}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="panel-section">
        <div className="section-head">
          <div className="section-title">Adjust</div>
          <button className="link-btn" onClick={() => editor.setImageLook({ ...DEFAULT_ADJUST })}>
            <RotateCcw size={14} /> Reset
          </button>
        </div>
        {SLIDERS.map((s) => (
          <Slider key={s.key} label={s.label} value={adjust[s.key]} min={s.min} max={s.max} onChange={(v) => setAdjust(s.key, v)} />
        ))}
      </div>
    </div>
  )
}
