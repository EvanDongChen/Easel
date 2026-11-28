import type { Editor } from '../editor/Editor'
import { TEMPLATES, applyTemplate } from '../editor/templates'

export function DesignPanel({ editor }: { editor: Editor }) {
  const ratio = editor.doc.height / editor.doc.width
  return (
    <div>
      <p className="muted small">Starter layouts that fit this design’s size. Click one to add it as a new page.</p>
      <div className="template-grid">
        {TEMPLATES.map((t) => (
          <button key={t.id} className="template-tile" onClick={() => void applyTemplate(editor, t)} title={t.name}>
            <div className="template-thumb" style={{ background: t.swatch[0], aspectRatio: `1 / ${Math.min(1.8, Math.max(0.55, ratio))}` }}>
              <span style={{ color: t.swatch[1], fontFamily: `"${t.fonts[0]}"` }}>Aa</span>
              <i style={{ background: t.swatch[2] }} />
            </div>
            <span className="template-name">{t.name}</span>
          </button>
        ))}
      </div>
    </div>
  )
}
