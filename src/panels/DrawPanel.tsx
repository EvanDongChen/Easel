import { useEffect } from 'react'
import { Highlighter, MousePointer2, PenLine, PenTool } from 'lucide-react'
import type { DrawMode, Editor } from '../editor/Editor'
import { Slider, Swatch } from '../components/ui'

const COLORS = ['#1d1f2b', '#ffffff', '#e5383b', '#ff8fab', '#9d4edd', '#4361ee', '#00b4d8', '#2b9348', '#ffd60a', '#fb8500']

export function DrawPanel({ editor }: { editor: Editor }) {
  const { mode, color, size } = editor.draw
  // Picking up the panel picks up the pen; leaving it puts the pen down.
  useEffect(() => {
    if (editor.draw.mode === 'off') editor.setDraw({ mode: 'pen' })
    return () => editor.setDraw({ mode: 'off' })
  }, [editor])
  const tools: { id: DrawMode; label: string; icon: React.ReactNode }[] = [
    { id: 'off', label: 'Select', icon: <MousePointer2 size={22} /> },
    { id: 'pen', label: 'Pen', icon: <PenLine size={22} /> },
    { id: 'marker', label: 'Marker', icon: <PenTool size={22} /> },
    { id: 'highlighter', label: 'Highlighter', icon: <Highlighter size={22} /> },
  ]
  return (
    <div>
      <div className="draw-tools">
        {tools.map((t) => (
          <button key={t.id} className={`draw-tool ${mode === t.id ? 'is-active' : ''}`} onClick={() => editor.setDraw({ mode: t.id })}>
            {t.icon}
            <span>{t.label}</span>
          </button>
        ))}
      </div>
      <div className="panel-section">
        <div className="section-title">Colour</div>
        <div className="swatch-grid">
          {COLORS.map((c) => (
            <Swatch key={c} color={c} active={c === color} onClick={() => editor.setDraw({ color: c, mode: mode === 'off' ? 'pen' : mode })} />
          ))}
          <label className="swatch swatch-custom" title="Custom colour">
            <input type="color" value={color} onChange={(e) => editor.setDraw({ color: e.target.value })} />
          </label>
        </div>
      </div>
      <div className="panel-section">
        <Slider label="Thickness" value={size} min={1} max={60} onChange={(v) => editor.setDraw({ size: v })} />
      </div>
      <p className="muted small">Each stroke becomes its own element. Press Esc to stop drawing.</p>
    </div>
  )
}
