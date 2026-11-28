import { useState } from 'react'
import { Search } from 'lucide-react'
import type { Editor } from '../editor/Editor'
import { LINE_PRESETS, SHAPES } from '../editor/shapes'
import { dragPayload } from './drag'

function LinePreview({ id }: { id: string }) {
  const dash = id === 'dashed' ? '10 7' : id === 'dotted' ? '0.1 8' : undefined
  return (
    <svg viewBox="0 0 100 20" width="100%" height="20">
      <line x1="6" y1="10" x2="94" y2="10" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeDasharray={dash} />
      {(id === 'arrow' || id === 'double-arrow') && (
        <polyline points="84,3 94,10 84,17" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      )}
      {id === 'double-arrow' && (
        <polyline points="16,3 6,10 16,17" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      )}
    </svg>
  )
}

export function ElementsPanel({ editor }: { editor: Editor }) {
  const [q, setQ] = useState('')
  const match = (s: string) => s.toLowerCase().includes(q.toLowerCase())
  const lines = LINE_PRESETS.filter((l) => match(l.label) || match('line'))
  const shapes = SHAPES.filter((s) => match(s.label) || match('shape'))
  return (
    <div>
      <div className="search-box">
        <Search size={18} />
        <input placeholder="Search shapes and lines" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {lines.length > 0 && (
        <div className="panel-section">
          <div className="section-title">Lines</div>
          <div className="line-grid">
            {lines.map((l) => (
              <button
                key={l.id}
                className="tile line-tile"
                title={l.label}
                onClick={() => editor.addLine(l.settings)}
                draggable
                onDragStart={(e) => dragPayload(e, { type: 'line', settings: l.settings })}
              >
                <LinePreview id={l.id} />
              </button>
            ))}
          </div>
        </div>
      )}
      {shapes.length > 0 && (
        <div className="panel-section">
          <div className="section-title">Shapes</div>
          <div className="shape-grid">
            {shapes.map((s) => (
              <button
                key={s.id}
                className="tile shape-tile"
                title={s.label}
                onClick={() => editor.addShape(s.id)}
                draggable
                onDragStart={(e) => dragPayload(e, { type: 'shape', id: s.id })}
              >
                <svg viewBox="-4 -4 108 108" width="100%" height="100%">
                  <path d={s.preview} fill="currentColor" />
                </svg>
              </button>
            ))}
          </div>
        </div>
      )}
      {!lines.length && !shapes.length && <p className="muted">Nothing matches “{q}”.</p>}
    </div>
  )
}
