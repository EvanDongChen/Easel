import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignStartHorizontal,
  AlignStartVertical,
  ArrowDown,
  ArrowDownToLine,
  ArrowUp,
  ArrowUpToLine,
  ClipboardPaste,
  Copy,
  CopyPlus,
  Eraser,
  Group,
  Image as ImageIcon,
  Lock,
  LockOpen,
  MoreHorizontal,
  Palette,
  Plus,
  Scissors,
  Trash2,
  Ungroup,
  BoxSelect,
} from 'lucide-react'
import { FabricImage, IText } from 'fabric'
import type { Editor } from '../editor/Editor'
import type { PanelState } from './SidePanel'
import { useRemoveBackground } from '../panels/EditImagePanel'

/** Small toolbar floating above the selection: lock, duplicate, delete, more. */
export function FloatingMenu(props: { editor: Editor; onMore: (x: number, y: number) => void }) {
  const { editor } = props
  const rect = editor.selectionScreenRect()
  const a = editor.canvas.getActiveObject()
  if (!rect || !a || editor.isTransforming || editor.canvas.isDrawingMode) return null
  const sel = editor.selected()
  const locked = sel.length > 0 && sel.every((o) => o.elocked)
  const host = editor.canvas.wrapperEl.getBoundingClientRect()
  const above = rect.top - 52 > 8
  const top = above ? rect.top - 52 : rect.top + rect.height + 52
  const left = Math.min(Math.max(rect.left + rect.width / 2, 110), host.width - 110)
  return (
    <div className="float-menu" style={{ top, left }} onPointerDown={(e) => e.stopPropagation()}>
      <button onClick={() => editor.setLocked(!locked)} aria-label={locked ? 'Unlock' : 'Lock'} data-tip={locked ? 'Unlock' : 'Lock'}>
        {locked ? <Lock size={17} /> : <LockOpen size={17} />}
      </button>
      {!(a instanceof IText && a.isEditing) && (
        <>
          <button onClick={() => void editor.duplicate()} aria-label="Duplicate" data-tip="Duplicate  Ctrl+D">
            <CopyPlus size={17} />
          </button>
          {!locked && (
            <button onClick={() => editor.deleteSelected()} aria-label="Delete" data-tip="Delete  Del">
              <Trash2 size={17} />
            </button>
          )}
        </>
      )}
      <button
        onClick={(e) => {
          const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
          props.onMore(r.left, r.bottom + 6)
        }}
        aria-label="More"
        data-tip="More"
      >
        <MoreHorizontal size={17} />
      </button>
    </div>
  )
}

type Item = { label: string; icon?: React.ReactNode; shortcut?: string; onClick: () => void; disabled?: boolean } | 'sep'

export function ContextMenu(props: {
  editor: Editor
  x: number
  y: number
  onClose: () => void
  openPanel: (p: PanelState) => void
}) {
  const { editor } = props
  const ref = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState({ left: props.x, top: props.y })
  const removeBg = useRemoveBackground(editor)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const r = el.getBoundingClientRect()
    setPos({
      left: Math.min(props.x, window.innerWidth - r.width - 8),
      top: Math.min(props.y, window.innerHeight - r.height - 8),
    })
  }, [props.x, props.y])
  useEffect(() => {
    const close = (e: Event) => {
      if (ref.current && !ref.current.contains(e.target as Node)) props.onClose()
    }
    const key = (e: KeyboardEvent) => e.key === 'Escape' && props.onClose()
    window.addEventListener('pointerdown', close, true)
    window.addEventListener('keydown', key)
    window.addEventListener('wheel', props.onClose, { passive: true })
    return () => {
      window.removeEventListener('pointerdown', close, true)
      window.removeEventListener('keydown', key)
      window.removeEventListener('wheel', props.onClose)
    }
  }, [props])

  const a = editor.canvas.getActiveObject()
  const kind = editor.kind
  const sel = editor.selected()
  const locked = sel.length > 0 && sel.every((o) => o.elocked)
  const items: Item[] = []
  if (a) {
    items.push(
      { label: 'Copy', icon: <Copy size={16} />, shortcut: 'Ctrl+C', onClick: () => editor.copy() },
      { label: 'Cut', icon: <Scissors size={16} />, shortcut: 'Ctrl+X', onClick: () => editor.cut(), disabled: locked },
      { label: 'Paste', icon: <ClipboardPaste size={16} />, shortcut: 'Ctrl+V', onClick: () => void editor.paste(), disabled: !editor.hasClipboard },
      { label: 'Duplicate', icon: <CopyPlus size={16} />, shortcut: 'Ctrl+D', onClick: () => void editor.duplicate() },
      { label: 'Delete', icon: <Trash2 size={16} />, shortcut: 'Del', onClick: () => editor.deleteSelected(), disabled: locked },
      'sep',
      { label: 'Bring forward', icon: <ArrowUp size={16} />, shortcut: 'Ctrl+]', onClick: () => editor.order('forward') },
      { label: 'Bring to front', icon: <ArrowUpToLine size={16} />, shortcut: 'Ctrl+Alt+]', onClick: () => editor.order('front') },
      { label: 'Send backward', icon: <ArrowDown size={16} />, shortcut: 'Ctrl+[', onClick: () => editor.order('backward') },
      { label: 'Send to back', icon: <ArrowDownToLine size={16} />, shortcut: 'Ctrl+Alt+[', onClick: () => editor.order('back') },
      'sep',
    )
    if (kind === 'multi') items.push({ label: 'Group', icon: <Group size={16} />, shortcut: 'Ctrl+G', onClick: () => editor.group() })
    if (kind === 'group') items.push({ label: 'Ungroup', icon: <Ungroup size={16} />, shortcut: 'Ctrl+Shift+G', onClick: () => editor.ungroup() })
    items.push({
      label: locked ? 'Unlock' : 'Lock',
      icon: locked ? <LockOpen size={16} /> : <Lock size={16} />,
      shortcut: 'Ctrl+Alt+Shift+L',
      onClick: () => editor.setLocked(!locked),
    })
    if (a instanceof FabricImage) {
      items.push(
        { label: 'Remove background', icon: <Eraser size={16} />, onClick: () => void removeBg(a) },
        { label: 'Set image as background', icon: <ImageIcon size={16} />, onClick: () => editor.setImageAsBackground(a) },
      )
    }
  } else {
    items.push(
      { label: 'Paste', icon: <ClipboardPaste size={16} />, shortcut: 'Ctrl+V', onClick: () => void editor.paste(), disabled: !editor.hasClipboard },
      { label: 'Select all', icon: <BoxSelect size={16} />, shortcut: 'Ctrl+A', onClick: () => editor.selectAll() },
      'sep',
      { label: 'Background colour', icon: <Palette size={16} />, onClick: () => props.openPanel({ type: 'color', target: 'background' }) },
      { label: 'Add page', icon: <Plus size={16} />, onClick: () => void editor.addPage() },
    )
  }

  return (
    <div className="ctx-menu" ref={ref} style={pos} role="menu" onContextMenu={(e) => e.preventDefault()}>
      {items.map((it, i) =>
        it === 'sep' ? (
          <hr key={i} />
        ) : (
          <button
            key={it.label}
            role="menuitem"
            disabled={it.disabled}
            onClick={() => {
              it.onClick()
              props.onClose()
            }}
          >
            <span className="ctx-icon">{it.icon}</span>
            <span className="ctx-label">{it.label}</span>
            {it.shortcut && <kbd>{it.shortcut}</kbd>}
          </button>
        ),
      )}
      {a && (
        <>
          <hr />
          <div className="ctx-align">
            <span>{kind === 'multi' ? 'Align' : 'Align to page'}</span>
            <div>
              {(
                [
                  ['left', <AlignStartVertical key="left" size={16} />],
                  ['center', <AlignCenterVertical key="center" size={16} />],
                  ['right', <AlignEndVertical key="right" size={16} />],
                  ['top', <AlignStartHorizontal key="top" size={16} />],
                  ['middle', <AlignCenterHorizontal key="middle" size={16} />],
                  ['bottom', <AlignEndHorizontal key="bottom" size={16} />],
                ] as const
              ).map(([d, icon]) => (
                <button key={d} aria-label={`Align ${d}`} data-tip={`Align ${d}`} onClick={() => editor.align(d)}>
                  {icon}
                </button>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  )
}

/** Page actions above the page and the "Add page" button below it. */
export function PageChrome(props: { editor: Editor }) {
  const { editor } = props
  const r = editor.pageScreenRect()
  const n = editor.doc.pages.length
  return (
    <>
      <div className="page-actions" style={{ left: r.left, top: r.top - 34, width: r.width }}>
        <span className="page-label">
          Page {editor.pageIndex + 1}
          {n > 1 ? ` of ${n}` : ''}
        </span>
        <div>
          <button onClick={() => editor.movePage(editor.pageIndex, editor.pageIndex - 1)} disabled={editor.pageIndex === 0} aria-label="Move page up" data-tip="Move page up">
            <ArrowUp size={16} />
          </button>
          <button onClick={() => editor.movePage(editor.pageIndex, editor.pageIndex + 1)} disabled={editor.pageIndex === n - 1} aria-label="Move page down" data-tip="Move page down">
            <ArrowDown size={16} />
          </button>
          <button onClick={() => void editor.duplicatePage()} aria-label="Duplicate page" data-tip="Duplicate page">
            <CopyPlus size={16} />
          </button>
          <button onClick={() => void editor.deletePage()} aria-label="Delete page" data-tip={n > 1 ? 'Delete page' : 'Clear page'}>
            <Trash2 size={16} />
          </button>
          <button onClick={() => void editor.addPage()} aria-label="Add page" data-tip="Add page">
            <Plus size={16} />
          </button>
        </div>
      </div>
      <button className="add-page-btn" style={{ left: r.left + r.width / 2, top: r.top + r.height + 18, width: Math.min(Math.max(r.width, 220), 420) }} onClick={() => void editor.addPage()}>
        <Plus size={16} /> Add page
      </button>
    </>
  )
}
