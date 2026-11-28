import { useMemo, useState } from 'react'
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignHorizontalSpaceAround,
  AlignStartHorizontal,
  AlignStartVertical,
  AlignVerticalSpaceAround,
  ArrowDown,
  ArrowDownToLine,
  ArrowUp,
  ArrowUpToLine,
  Eye,
  EyeOff,
  Lock,
  LockOpen,
  Unlink,
  Link,
} from 'lucide-react'
import { ActiveSelection, FabricImage, Group, Textbox } from 'fabric'
import type { FabricObject } from 'fabric'
import type { EObj, Editor } from '../editor/Editor'
import { NumberField } from '../components/ui'

export function PositionPanel({ editor }: { editor: Editor }) {
  const [tab, setTab] = useState<'arrange' | 'layers'>('arrange')
  return (
    <div>
      <div className="tabs">
        <button className={tab === 'arrange' ? 'is-active' : ''} onClick={() => setTab('arrange')}>
          Arrange
        </button>
        <button className={tab === 'layers' ? 'is-active' : ''} onClick={() => setTab('layers')}>
          Layers
        </button>
      </div>
      {tab === 'arrange' ? <Arrange editor={editor} /> : <Layers editor={editor} />}
    </div>
  )
}

function B(p: { label: string; icon: React.ReactNode; onClick: () => void; disabled?: boolean }) {
  return (
    <button className="arrange-btn" onClick={p.onClick} disabled={p.disabled}>
      {p.icon}
      {p.label}
    </button>
  )
}

function Arrange({ editor }: { editor: Editor }) {
  const a = editor.canvas.getActiveObject()
  const multi = a instanceof ActiveSelection
  const g = editor.geometry()
  const [ratio, setRatio] = useState(true)
  if (!a || !g) return <p className="muted">Select an element to arrange it.</p>
  const objs = editor.canvas.getObjects()
  const idx = multi ? -1 : objs.indexOf(a)
  return (
    <div>
      <div className="arrange-grid">
        <B label="Forward" icon={<ArrowUp size={16} />} onClick={() => editor.order('forward')} disabled={idx === objs.length - 1} />
        <B label="Backward" icon={<ArrowDown size={16} />} onClick={() => editor.order('backward')} disabled={idx === 0} />
        <B label="To front" icon={<ArrowUpToLine size={16} />} onClick={() => editor.order('front')} disabled={idx === objs.length - 1} />
        <B label="To back" icon={<ArrowDownToLine size={16} />} onClick={() => editor.order('back')} disabled={idx === 0} />
      </div>
      <div className="section-title">{multi ? 'Align elements' : 'Align to page'}</div>
      <div className="arrange-grid">
        <B label="Top" icon={<AlignStartHorizontal size={16} />} onClick={() => editor.align('top')} />
        <B label="Left" icon={<AlignStartVertical size={16} />} onClick={() => editor.align('left')} />
        <B label="Middle" icon={<AlignCenterHorizontal size={16} />} onClick={() => editor.align('middle')} />
        <B label="Centre" icon={<AlignCenterVertical size={16} />} onClick={() => editor.align('center')} />
        <B label="Bottom" icon={<AlignEndHorizontal size={16} />} onClick={() => editor.align('bottom')} />
        <B label="Right" icon={<AlignEndVertical size={16} />} onClick={() => editor.align('right')} />
      </div>
      {multi && (
        <>
          <div className="section-title">Space evenly</div>
          <div className="arrange-grid">
            <B label="Horizontally" icon={<AlignHorizontalSpaceAround size={16} />} onClick={() => editor.distribute('h')} disabled={(a as ActiveSelection).size() < 3} />
            <B label="Vertically" icon={<AlignVerticalSpaceAround size={16} />} onClick={() => editor.distribute('v')} disabled={(a as ActiveSelection).size() < 3} />
          </div>
        </>
      )}
      {!multi && (
        <>
          <div className="section-title">Advanced</div>
          <div className="geo-grid">
            <NumberField label="Width" value={g.width} suffix="px" min={1} onCommit={(v) => editor.setGeometry({ width: v }, ratio)} />
            <NumberField
              label="Height"
              value={g.height}
              suffix="px"
              min={1}
              onCommit={(v) => editor.setGeometry({ height: v }, ratio)}
              className={a instanceof Textbox ? 'is-readonly' : ''}
            />
            <button className={`icon-btn ratio-btn ${ratio ? 'is-active' : ''}`} onClick={() => setRatio(!ratio)} data-tip="Lock aspect ratio" aria-label="Lock aspect ratio">
              {ratio ? <Link size={16} /> : <Unlink size={16} />}
            </button>
            <NumberField label="X" value={g.x} suffix="px" onCommit={(v) => editor.setGeometry({ x: v })} />
            <NumberField label="Y" value={g.y} suffix="px" onCommit={(v) => editor.setGeometry({ y: v })} />
            <NumberField label="Rotate" value={g.angle} suffix="°" onCommit={(v) => editor.setGeometry({ angle: v })} />
          </div>
        </>
      )}
    </div>
  )
}

function layerName(o: EObj) {
  if (o.ename) return o.ename
  if (o instanceof Textbox) return o.text.slice(0, 30) || 'Text'
  if (o instanceof FabricImage) return 'Image'
  if (o instanceof Group) return 'Group'
  if (o.eShape) return o.eShape.charAt(0).toUpperCase() + o.eShape.slice(1).replace(/-/g, ' ')
  if (o.eLine) return 'Line'
  return o.type === 'path' ? 'Drawing' : 'Shape'
}

function thumbOf(o: FabricObject) {
  try {
    const m = 44 / Math.max(o.getScaledWidth(), o.getScaledHeight(), 1)
    return o.toDataURL({ multiplier: Math.min(1, m) * 2, format: 'png' })
  } catch {
    return ''
  }
}

function Layers({ editor }: { editor: Editor }) {
  const objs = editor.canvas.getObjects() as EObj[]
  const active = new Set(editor.canvas.getActiveObjects())
  const [drag, setDrag] = useState<number | null>(null)
  const [overIdx, setOverIdx] = useState<number | null>(null)
  const list = [...objs].reverse()
  // Thumbnails are cheap enough to rebuild when the page changes.
  const thumbs = useMemo(() => new Map(objs.map((o) => [o, thumbOf(o)])), [editor.version]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!objs.length) return <p className="muted">This page has no elements yet.</p>
  return (
    <div className="layers">
      {list.map((o, i) => {
        const realIndex = objs.length - 1 - i
        return (
          <div
            key={o.eid ?? i}
            className={`layer ${active.has(o) ? 'is-active' : ''} ${o.visible === false ? 'is-hidden' : ''} ${overIdx === realIndex && drag !== null ? 'is-over' : ''}`}
            draggable
            onDragStart={(e) => {
              setDrag(realIndex)
              e.dataTransfer.effectAllowed = 'move'
            }}
            onDragOver={(e) => {
              if (drag === null) return
              e.preventDefault()
              setOverIdx(realIndex)
            }}
            onDragEnd={() => {
              setDrag(null)
              setOverIdx(null)
            }}
            onDrop={(e) => {
              e.preventDefault()
              if (drag !== null && drag !== realIndex) editor.moveLayer(objs[drag], realIndex)
              setDrag(null)
              setOverIdx(null)
            }}
            onClick={(e) => {
              if (o.visible === false) return
              if (e.shiftKey || e.ctrlKey || e.metaKey) {
                const cur = editor.selected()
                editor.select(cur.includes(o) ? cur.filter((x) => x !== o) : [...cur, o])
              } else editor.select(o)
            }}
          >
            <div className="layer-thumb">{thumbs.get(o) && <img src={thumbs.get(o)} alt="" />}</div>
            <span className="layer-name">{layerName(o)}</span>
            <button
              className="icon-btn sm"
              aria-label={o.elocked ? 'Unlock' : 'Lock'}
              data-tip={o.elocked ? 'Unlock' : 'Lock'}
              onClick={(e) => {
                e.stopPropagation()
                editor.setLocked(!o.elocked, [o])
              }}
            >
              {o.elocked ? <Lock size={14} /> : <LockOpen size={14} className="faint" />}
            </button>
            <button
              className="icon-btn sm"
              aria-label={o.visible === false ? 'Show' : 'Hide'}
              data-tip={o.visible === false ? 'Show' : 'Hide'}
              onClick={(e) => {
                e.stopPropagation()
                editor.setVisible(o, o.visible === false)
              }}
            >
              {o.visible === false ? <EyeOff size={14} /> : <Eye size={14} className="faint" />}
            </button>
          </div>
        )
      })}
      <p className="muted small">Drag layers to reorder. Shift-click to select several.</p>
    </div>
  )
}
