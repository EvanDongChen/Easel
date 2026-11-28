import { useRef, useState } from 'react'
import type { FabricImage } from 'fabric'
import type { Editor } from '../editor/Editor'
import { Modal } from './ui'

type R = { x: number; y: number; width: number; height: number }

const RATIOS: { label: string; r: number | null }[] = [
  { label: 'Free', r: null },
  { label: 'Original', r: -1 },
  { label: '1:1', r: 1 },
  { label: '4:5', r: 4 / 5 },
  { label: '3:2', r: 3 / 2 },
  { label: '16:9', r: 16 / 9 },
  { label: '9:16', r: 9 / 16 },
]

/** Crop in image pixels. Drag inside to move the crop, drag handles to resize. */
export function CropDialog({ editor, img, onClose }: { editor: Editor; img: FabricImage; onClose: () => void }) {
  const el = img.getElement() as HTMLImageElement
  const nw = (el as HTMLImageElement).naturalWidth || el.width
  const nh = (el as HTMLImageElement).naturalHeight || el.height
  const [rect, setRect] = useState<R>({ x: img.cropX ?? 0, y: img.cropY ?? 0, width: img.width, height: img.height })
  const [ratio, setRatio] = useState<number | null>(null)
  const box = useRef<HTMLDivElement>(null)
  const maxW = Math.min(window.innerWidth * 0.8, 860)
  const maxH = window.innerHeight * 0.62
  const s = Math.min(maxW / nw, maxH / nh)

  const clamp = (r: R): R => {
    const width = Math.max(10, Math.min(r.width, nw))
    const height = Math.max(10, Math.min(r.height, nh))
    return { width, height, x: Math.max(0, Math.min(r.x, nw - width)), y: Math.max(0, Math.min(r.y, nh - height)) }
  }

  const applyRatio = (r: number | null) => {
    setRatio(r)
    if (r === null) return
    const target = r === -1 ? nw / nh : r
    let w = rect.width
    let h = w / target
    if (h > nh) {
      h = nh
      w = h * target
    }
    if (w > nw) {
      w = nw
      h = w / target
    }
    const cx = rect.x + rect.width / 2
    const cy = rect.y + rect.height / 2
    setRect(clamp({ x: cx - w / 2, y: cy - h / 2, width: w, height: h }))
  }

  const startDrag = (e: React.PointerEvent, mode: 'move' | 'tl' | 'tr' | 'bl' | 'br') => {
    e.preventDefault()
    e.stopPropagation()
    const start = { x: e.clientX, y: e.clientY, r: rect }
    const target = ratio === null ? null : ratio === -1 ? nw / nh : ratio
    const move = (ev: PointerEvent) => {
      const dx = (ev.clientX - start.x) / s
      const dy = (ev.clientY - start.y) / s
      const r = { ...start.r }
      if (mode === 'move') {
        r.x += dx
        r.y += dy
        setRect(clamp(r))
        return
      }
      const left = mode === 'tl' || mode === 'bl'
      const top = mode === 'tl' || mode === 'tr'
      let x1 = start.r.x
      let y1 = start.r.y
      let x2 = start.r.x + start.r.width
      let y2 = start.r.y + start.r.height
      if (left) x1 = Math.min(x2 - 10, Math.max(0, x1 + dx))
      else x2 = Math.max(x1 + 10, Math.min(nw, x2 + dx))
      if (top) y1 = Math.min(y2 - 10, Math.max(0, y1 + dy))
      else y2 = Math.max(y1 + 10, Math.min(nh, y2 + dy))
      let w = x2 - x1
      let h = y2 - y1
      if (target) {
        h = w / target
        if (top) y1 = y2 - h
        else y2 = y1 + h
        if (y1 < 0 || y2 > nh) {
          h = top ? y2 : nh - y1
          w = h * target
          if (top) y1 = y2 - h
          if (left) x1 = x2 - w
        }
      }
      setRect(clamp({ x: left ? x2 - w : x1, y: top ? y2 - h : y1, width: w, height: h }))
    }
    const up = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }

  return (
    <Modal onClose={onClose} className="crop-modal">
      <h3 className="modal-title">Crop image</h3>
      <div className="seg crop-ratios">
        {RATIOS.map((r) => (
          <button key={r.label} className={ratio === r.r ? 'is-active' : ''} onClick={() => applyRatio(r.r)}>
            {r.label}
          </button>
        ))}
      </div>
      <div className="crop-stage" ref={box} style={{ width: nw * s, height: nh * s }}>
        <img src={img.getSrc()} alt="" draggable={false} style={{ width: nw * s, height: nh * s }} />
        <div
          className="crop-rect"
          style={{ left: rect.x * s, top: rect.y * s, width: rect.width * s, height: rect.height * s }}
          onPointerDown={(e) => startDrag(e, 'move')}
        >
          <i className="crop-grid" />
          {(['tl', 'tr', 'bl', 'br'] as const).map((h) => (
            <span key={h} className={`crop-handle ${h}`} onPointerDown={(e) => startDrag(e, h)} />
          ))}
        </div>
      </div>
      <div className="modal-actions">
        <span className="muted small">
          {Math.round(rect.width)} × {Math.round(rect.height)} px
        </span>
        <button className="btn" onClick={() => setRect({ x: 0, y: 0, width: nw, height: nh })}>
          Reset
        </button>
        <button className="btn" onClick={onClose}>
          Cancel
        </button>
        <button
          className="btn btn-primary"
          onClick={() => {
            editor.crop(img, { x: Math.round(rect.x), y: Math.round(rect.y), width: Math.round(rect.width), height: Math.round(rect.height) })
            onClose()
          }}
        >
          Done
        </button>
      </div>
    </Modal>
  )
}
