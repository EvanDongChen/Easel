import { useMemo, useState } from 'react'
import { Pipette } from 'lucide-react'
import type { Editor } from '../editor/Editor'
import { Swatch } from '../components/ui'

export const DEFAULT_COLORS = [
  '#000000', '#3f4250', '#6b7080', '#a3a8b5', '#d9dce3', '#ffffff',
  '#e5383b', '#ff6b6b', '#ff8fab', '#c9184a', '#9d4edd', '#c77dff',
  '#3a0ca3', '#4361ee', '#4cc9f0', '#00b4d8', '#0f9d8a', '#2ec4b6',
  '#2b9348', '#80b918', '#c5e063', '#ffd60a', '#ffb703', '#fb8500',
  '#f77f00', '#bc6c25', '#7f5539', '#ffe8d6', '#fefae0', '#e9edc9',
]

export type ColorTarget = 'text' | 'fill' | 'stroke' | 'background' | 'effect'

function collectDocColors(editor: Editor): string[] {
  const seen = new Set<string>()
  const add = (c: unknown) => {
    if (typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c)) seen.add(c.toLowerCase())
  }
  for (const p of editor.doc.pages) {
    add(p.background)
    const walk = (list: Record<string, unknown>[]) => {
      for (const o of list) {
        add(o.fill)
        if ((o.strokeWidth as number) > 0) add(o.stroke)
        if (Array.isArray(o.objects)) walk(o.objects as Record<string, unknown>[])
      }
    }
    walk(p.objects)
  }
  for (const o of editor.canvas.getObjects()) {
    add(o.fill)
    if (o.strokeWidth > 0) add(o.stroke)
  }
  return [...seen].slice(0, 18)
}

export function ColorPanel(props: {
  editor: Editor
  value: string
  onPick: (c: string) => void
  allowTransparent?: boolean
}) {
  const { editor } = props
  const docColors = useMemo(() => collectDocColors(editor), [editor, editor.version])
  const [hex, setHex] = useState(props.value?.startsWith('#') ? props.value : '#000000')
  const pick = (c: string) => {
    setHex(c)
    props.onPick(c)
  }
  const eyedropper = async () => {
    const ED = (window as unknown as { EyeDropper?: new () => { open: () => Promise<{ sRGBHex: string }> } }).EyeDropper
    if (!ED) return
    try {
      const r = await new ED().open()
      pick(r.sRGBHex)
    } catch {
      /* cancelled */
    }
  }
  const hasEyedropper = 'EyeDropper' in window
  return (
    <div className="color-panel">
      <div className="panel-section">
        <div className="section-title">Custom colour</div>
        <div className="custom-color">
          <label className="color-well" style={{ background: hex }}>
            <input type="color" value={hex} onChange={(e) => pick(e.target.value)} aria-label="Pick a colour" />
          </label>
          <input
            className="hex-input"
            value={hex}
            onChange={(e) => {
              const v = e.target.value
              setHex(v)
              if (/^#[0-9a-f]{6}$/i.test(v)) props.onPick(v)
            }}
            spellCheck={false}
          />
          {hasEyedropper && (
            <button className="icon-btn" onClick={eyedropper} data-tip="Pick from screen" aria-label="Pick from screen">
              <Pipette size={18} />
            </button>
          )}
        </div>
      </div>
      {docColors.length > 0 && (
        <div className="panel-section">
          <div className="section-title">Document colours</div>
          <div className="swatch-grid">
            {docColors.map((c) => (
              <Swatch key={c} color={c} active={c === props.value?.toLowerCase()} onClick={() => pick(c)} />
            ))}
          </div>
        </div>
      )}
      <div className="panel-section">
        <div className="section-title">Default colours</div>
        <div className="swatch-grid">
          {props.allowTransparent && (
            <Swatch color="transparent" title="No colour" onClick={() => props.onPick('transparent')} />
          )}
          {DEFAULT_COLORS.map((c) => (
            <Swatch key={c} color={c} active={c === props.value?.toLowerCase()} onClick={() => pick(c)} />
          ))}
        </div>
      </div>
    </div>
  )
}
