import { ChevronLeft, CloudUpload, LayoutTemplate, PenLine, Shapes, Type, X } from 'lucide-react'
import { FabricImage, Textbox } from 'fabric'
import type { EObj, Editor } from '../editor/Editor'
import { ColorPanel, type ColorTarget } from '../panels/ColorPanel'
import { TextPanel, FontPanel, EffectsPanel } from '../panels/TextPanels'
import { ElementsPanel } from '../panels/ElementsPanel'
import { UploadsPanel } from '../panels/UploadsPanel'
import { DrawPanel } from '../panels/DrawPanel'
import { DesignPanel } from '../panels/DesignPanel'
import { PositionPanel } from '../panels/PositionPanel'
import { EditImagePanel } from '../panels/EditImagePanel'

export type Tab = 'design' | 'elements' | 'text' | 'uploads' | 'draw'

export type PanelState =
  | { type: 'tab'; tab: Tab }
  | { type: 'color'; target: ColorTarget }
  | { type: 'font' }
  | { type: 'effects' }
  | { type: 'position' }
  | { type: 'image' }
  | { type: 'closed'; tab: Tab }

const TABS: { id: Tab; label: string; icon: React.ReactNode }[] = [
  { id: 'design', label: 'Design', icon: <LayoutTemplate size={22} /> },
  { id: 'elements', label: 'Elements', icon: <Shapes size={22} /> },
  { id: 'text', label: 'Text', icon: <Type size={22} /> },
  { id: 'uploads', label: 'Uploads', icon: <CloudUpload size={22} /> },
  { id: 'draw', label: 'Draw', icon: <PenLine size={22} /> },
]

/** Whether a selection-specific panel still makes sense for the current selection. */
export function panelFits(p: PanelState, editor: Editor) {
  const k = editor.kind
  switch (p.type) {
    case 'font':
    case 'effects':
      return k === 'text'
    case 'image':
      return k === 'image'
    case 'position':
      return k !== 'none'
    case 'color':
      if (p.target === 'background') return k === 'none'
      if (p.target === 'text') return k === 'text'
      if (p.target === 'fill') return k === 'shape'
      return k === 'shape' || k === 'line' || k === 'drawing'
    default:
      return true
  }
}

export function Rail(props: { panel: PanelState; lastTab: Tab; setPanel: (p: PanelState) => void }) {
  const current = props.panel.type === 'tab' ? props.panel.tab : null
  return (
    <nav className="rail">
      {TABS.map((t) => (
        <button
          key={t.id}
          className={`rail-btn ${current === t.id ? 'is-active' : ''}`}
          onClick={() => props.setPanel(current === t.id ? { type: 'closed', tab: t.id } : { type: 'tab', tab: t.id })}
        >
          <span className="rail-icon">{t.icon}</span>
          <span>{t.label}</span>
        </button>
      ))}
    </nav>
  )
}

const TITLES: Record<string, string> = {
  design: 'Templates',
  elements: 'Elements',
  text: 'Text',
  uploads: 'Uploads',
  draw: 'Draw',
  font: 'Font',
  effects: 'Effects',
  position: 'Position',
  image: 'Edit image',
}

export function SidePanel(props: { editor: Editor; panel: PanelState; lastTab: Tab; setPanel: (p: PanelState) => void }) {
  const { editor, panel, setPanel } = props
  if (panel.type === 'closed') return null
  const back = () => setPanel({ type: 'tab', tab: props.lastTab })
  const title =
    panel.type === 'tab'
      ? TITLES[panel.tab]
      : panel.type === 'color'
        ? { text: 'Text colour', fill: 'Colour', stroke: panel.target === 'stroke' && editor.kind === 'shape' ? 'Border colour' : 'Colour', background: 'Background colour', effect: 'Effect colour' }[panel.target]
        : TITLES[panel.type]

  let body: React.ReactNode = null
  if (panel.type === 'tab') {
    body = {
      design: <DesignPanel editor={editor} />,
      elements: <ElementsPanel editor={editor} />,
      text: <TextPanel editor={editor} />,
      uploads: <UploadsPanel editor={editor} />,
      draw: <DrawPanel editor={editor} />,
    }[panel.tab]
  } else if (panel.type === 'font') body = <FontPanel editor={editor} />
  else if (panel.type === 'effects') body = <EffectsPanel editor={editor} />
  else if (panel.type === 'position') body = <PositionPanel editor={editor} />
  else if (panel.type === 'image') body = <EditImagePanel editor={editor} />
  else if (panel.type === 'color') {
    const a = editor.active as EObj | undefined
    let value = '#000000'
    let onPick: (c: string) => void = () => {}
    if (panel.target === 'background') {
      value = editor.page.background
      onPick = (c) => editor.setBackground(c)
    } else if (panel.target === 'text' && a instanceof Textbox) {
      value = editor.getTextColor(a)
      onPick = (c) => editor.setTextColorAll(c)
    } else if (panel.target === 'fill') {
      value = (a?.fill as string) ?? '#000000'
      onPick = (c) => editor.update({ fill: c })
    } else if (panel.target === 'stroke') {
      value = (a?.stroke as string) ?? '#000000'
      onPick = (c) => (a?.eLine ? editor.setLineProps({}, { stroke: c }) : editor.update({ stroke: c }))
    }
    body = (
      <ColorPanel
        key={`${panel.target}-${a?.eid ?? 'page'}`}
        editor={editor}
        value={value}
        onPick={onPick}
        allowTransparent={panel.target === 'background' || panel.target === 'fill'}
      />
    )
  }
  const isTab = panel.type === 'tab'
  return (
    <aside className="side-panel">
      <header className="panel-head">
        {!isTab && (
          <button className="icon-btn" onClick={back} aria-label="Back">
            <ChevronLeft size={20} />
          </button>
        )}
        <h2>{title}</h2>
        <button className="icon-btn" onClick={() => setPanel({ type: 'closed', tab: props.lastTab })} aria-label="Close panel">
          <X size={18} />
        </button>
      </header>
      <div className="panel-body" key={panel.type === 'tab' ? panel.tab : panel.type}>
        {body}
      </div>
    </aside>
  )
}

export function isImage(o: unknown): o is FabricImage {
  return o instanceof FabricImage
}
