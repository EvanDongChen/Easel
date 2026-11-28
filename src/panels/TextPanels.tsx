import { useMemo, useState } from 'react'
import { Check, Search, Type } from 'lucide-react'
import { Textbox } from 'fabric'
import type { Editor } from '../editor/Editor'
import { FONTS } from '../lib/fonts'
import { TEXT_EFFECTS, type TextEffectId } from '../editor/effects'
import { Swatch } from '../components/ui'
import { DEFAULT_COLORS } from './ColorPanel'
import { dragPayload } from './drag'

export function TextPanel({ editor }: { editor: Editor }) {
  const presets = [
    { id: 'heading' as const, label: 'Add a heading', cls: 'tp-heading' },
    { id: 'subheading' as const, label: 'Add a subheading', cls: 'tp-sub' },
    { id: 'body' as const, label: 'Add a little bit of body text', cls: 'tp-body' },
  ]
  return (
    <div>
      <button className="btn btn-primary btn-block" onClick={() => void editor.addText('body', undefined, 'Your text')}>
        <Type size={18} /> Add a text box
      </button>
      <div className="panel-section">
        <div className="section-title">Default text styles</div>
        {presets.map((p) => (
          <button
            key={p.id}
            className={`text-preset ${p.cls}`}
            onClick={() => void editor.addText(p.id)}
            draggable
            onDragStart={(e) => dragPayload(e, { type: 'text', preset: p.id })}
          >
            {p.label}
          </button>
        ))}
      </div>
      <div className="panel-section">
        <div className="section-title">Font combinations</div>
        <div className="combo-grid">
          {COMBOS.map((c) => (
            <button key={c.id} className="combo" onClick={() => void addCombo(editor, c)}>
              <span style={{ fontFamily: c.title.font, fontWeight: c.title.weight, fontSize: 22, lineHeight: 1.05 }}>
                {c.title.text}
              </span>
              <span style={{ fontFamily: c.body.font, fontSize: 11, opacity: 0.75 }}>{c.body.text}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

const COMBOS = [
  {
    id: 'editorial',
    title: { text: 'Slow mornings', font: 'Playfair Display', weight: 700 },
    body: { text: 'A journal of small rituals', font: 'Lato' },
  },
  {
    id: 'loud',
    title: { text: 'BIG NEWS', font: 'Anton', weight: 400 },
    body: { text: 'Doors open at 7 pm', font: 'Poppins' },
  },
  {
    id: 'friendly',
    title: { text: 'Hello there', font: 'Pacifico', weight: 400 },
    body: { text: 'You are invited', font: 'Nunito' },
  },
  {
    id: 'tech',
    title: { text: 'Launch day', font: 'Space Mono', weight: 700 },
    body: { text: 'Version 2.0 is here', font: 'Inter' },
  },
]

async function addCombo(editor: Editor, c: (typeof COMBOS)[number]) {
  const title = await editor.addText('heading', undefined, c.title.text)
  title.exitEditing()
  await editor.setFont(c.title.font)
  editor.updateText({ fontWeight: c.title.weight >= 600 ? 'bold' : 'normal' })
  const body = await editor.addText('body', undefined, c.body.text)
  body.exitEditing()
  await editor.setFont(c.body.font)
  body.set({ top: title.top + title.height / 2 + body.height / 2 + editor.doc.height * 0.02 })
  body.setCoords()
  editor.select([title, body])
}

export function FontPanel({ editor }: { editor: Editor }) {
  const [q, setQ] = useState('')
  const a = editor.active
  const current = a instanceof Textbox ? a.fontFamily : ''
  const used = useMemo(() => {
    const s = new Set<string>()
    for (const o of editor.canvas.getObjects()) if (o instanceof Textbox) s.add(o.fontFamily)
    return [...s]
  }, [editor, editor.version])
  const list = FONTS.filter((f) => f.family.toLowerCase().includes(q.toLowerCase()))
  const row = (family: string) => (
    <button key={family} className={`font-row ${family === current ? 'is-active' : ''}`} onClick={() => void editor.setFont(family)}>
      <span style={{ fontFamily: `"${family}"` }}>{family}</span>
      {family === current && <Check size={16} />}
    </button>
  )
  return (
    <div>
      <div className="search-box">
        <Search size={18} />
        <input placeholder="Search fonts" value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
      </div>
      {!q && used.length > 0 && (
        <div className="panel-section">
          <div className="section-title">Document fonts</div>
          {used.map(row)}
        </div>
      )}
      <div className="panel-section">
        <div className="section-title">{q ? 'Results' : 'All fonts'}</div>
        {list.map((f) => row(f.family))}
        {!list.length && <p className="muted">No fonts match “{q}”.</p>}
      </div>
    </div>
  )
}

const FX_NEEDS_COLOR: TextEffectId[] = ['shadow', 'splice', 'outline', 'echo', 'neon', 'background']

export function EffectsPanel({ editor }: { editor: Editor }) {
  const a = editor.active as (Textbox & { eFx?: TextEffectId; eFxColor?: string }) | undefined
  const fx = a?.eFx ?? 'none'
  return (
    <div>
      <div className="section-title">Style</div>
      <div className="fx-grid">
        {TEXT_EFFECTS.map((f) => (
          <button key={f.id} className={`fx-tile ${fx === f.id ? 'is-active' : ''}`} onClick={() => editor.setTextEffect(f.id)}>
            <span className={`fx-preview fx-${f.id}`}>Ag</span>
            <span className="fx-label">{f.label}</span>
          </button>
        ))}
      </div>
      {FX_NEEDS_COLOR.includes(fx) && (
        <div className="panel-section">
          <div className="section-title">Effect colour</div>
          <div className="swatch-grid">
            {DEFAULT_COLORS.slice(0, 24).map((c) => (
              <Swatch key={c} color={c} active={a?.eFxColor === c} onClick={() => editor.setTextEffect(fx, c)} />
            ))}
          </div>
          <label className="color-inline">
            <input type="color" value={a?.eFxColor?.startsWith('#') ? a.eFxColor : '#000000'} onChange={(e) => editor.setTextEffect(fx, e.target.value)} />
            Custom colour
          </label>
        </div>
      )}
      <p className="muted small">Curved text is not available yet.</p>
    </div>
  )
}
