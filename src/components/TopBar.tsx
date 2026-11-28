import { useState } from 'react'
import { Check, ChevronDown, CloudOff, Cloud, Download, FilePlus2, Home, Redo2, Ruler, Undo2, Copy, Trash2 } from 'lucide-react'
import type { Editor } from '../editor/Editor'
import { exportDesign, type ExportFormat } from '../editor/render'
import { SIZE_PRESETS } from '../lib/presets'
import { IconBtn, Modal, NumberField, Popover, Spinner, Toggle, toast, ConfirmModal } from './ui'

export type SaveState = 'saved' | 'saving' | 'dirty' | 'error'

export function TopBar(props: {
  editor: Editor
  saveState: SaveState
  onRename: (name: string) => void
  onHome: () => void
  onNew: () => void
  onCopy: () => void
  onDelete: () => void
}) {
  const { editor } = props
  const [resizeOpen, setResizeOpen] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  return (
    <header className="top-bar">
      <IconBtn title="Home" onClick={props.onHome} className="tb-light">
        <Home size={20} />
      </IconBtn>
      <Popover
        width={240}
        trigger={(open, toggle) => (
          <button className={`top-btn ${open ? 'is-active' : ''}`} onClick={toggle}>
            File
          </button>
        )}
      >
        {(close) => (
          <div className="menu-list">
            <button
              onClick={() => {
                close()
                props.onNew()
              }}
            >
              <FilePlus2 size={16} /> Create new design
            </button>
            <button
              onClick={() => {
                close()
                props.onCopy()
              }}
            >
              <Copy size={16} /> Make a copy
            </button>
            <button
              onClick={() => {
                close()
                setResizeOpen(true)
              }}
            >
              <Ruler size={16} /> Resize
            </button>
            <hr />
            <button
              className="danger"
              onClick={() => {
                close()
                setConfirmDelete(true)
              }}
            >
              <Trash2 size={16} /> Delete design
            </button>
          </div>
        )}
      </Popover>
      <button className="top-btn" onClick={() => setResizeOpen(true)}>
        Resize
      </button>
      <span className="top-sep" />
      <IconBtn title="Undo" shortcut="Ctrl+Z" onClick={() => void editor.undo()} disabled={!editor.canUndo} className="tb-light">
        <Undo2 size={20} />
      </IconBtn>
      <IconBtn title="Redo" shortcut="Ctrl+Y" onClick={() => void editor.redo()} disabled={!editor.canRedo} className="tb-light">
        <Redo2 size={20} />
      </IconBtn>
      <span className="save-state" data-tip={props.saveState === 'error' ? 'Could not save' : props.saveState === 'saved' ? 'All changes saved on this computer' : 'Saving…'}>
        {props.saveState === 'error' ? <CloudOff size={18} /> : props.saveState === 'saved' ? <Cloud size={18} /> : <Spinner size={14} />}
      </span>
      <div className="top-spacer" />
      <input
        className="title-input"
        defaultValue={editor.doc.name}
        key={editor.doc.id}
        onBlur={(e) => {
          const v = e.target.value.trim() || 'Untitled design'
          e.target.value = v
          if (v !== editor.doc.name) props.onRename(v)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === 'Escape') (e.target as HTMLInputElement).blur()
        }}
        aria-label="Design title"
        spellCheck={false}
      />
      <span className="doc-size">
        {editor.doc.width} × {editor.doc.height} px
      </span>
      <DownloadMenu editor={editor} />
      {resizeOpen && <ResizeDialog editor={editor} onClose={() => setResizeOpen(false)} />}
      {confirmDelete && (
        <ConfirmModal
          title="Delete this design?"
          body="It will be removed from this computer. This can't be undone."
          confirm="Delete design"
          danger
          onConfirm={props.onDelete}
          onClose={() => setConfirmDelete(false)}
        />
      )}
    </header>
  )
}

function DownloadMenu({ editor }: { editor: Editor }) {
  const [format, setFormat] = useState<ExportFormat>('png')
  const [mult, setMult] = useState(1)
  const [quality, setQuality] = useState(90)
  const [transparent, setTransparent] = useState(false)
  const [which, setWhich] = useState<'all' | 'current'>('all')
  const [busy, setBusy] = useState<string | null>(null)
  const multi = editor.doc.pages.length > 1
  const run = async (close: () => void) => {
    setBusy('Preparing…')
    try {
      editor.syncPage()
      const pages = which === 'all' ? editor.doc.pages.map((_, i) => i) : [editor.pageIndex]
      await exportDesign(
        editor.doc,
        { format, multiplier: mult, quality: quality / 100, transparent, pages },
        (d, t) => setBusy(t > 1 ? `Page ${d} of ${t}…` : 'Finishing…'),
      )
      close()
    } catch (err) {
      console.error(err)
      toast('Download failed', 'error')
    } finally {
      setBusy(null)
    }
  }
  return (
    <Popover
      align="right"
      width={340}
      trigger={(open, toggle) => (
        <button className={`btn btn-download ${open ? 'is-active' : ''}`} onClick={toggle}>
          <Download size={18} /> Download
        </button>
      )}
    >
      {(close) => (
        <div className="download">
          <h3>Download</h3>
          <label className="field-label">File type</label>
          <div className="format-list">
            {(
              [
                ['png', 'PNG', 'Best for complex images and transparency'],
                ['jpg', 'JPG', 'Small file size, good for photos'],
                ['pdf', 'PDF', 'Best for documents and printing'],
              ] as const
            ).map(([id, label, hint]) => (
              <button key={id} className={`format ${format === id ? 'is-active' : ''}`} onClick={() => setFormat(id)}>
                <strong>{label}</strong>
                <span>{hint}</span>
                {format === id && <Check size={16} />}
              </button>
            ))}
          </div>
          <label className="field-label">
            Size × <span className="muted">{Math.round(editor.doc.width * mult)} × {Math.round(editor.doc.height * mult)} px</span>
          </label>
          <div className="seg">
            {[0.5, 1, 1.5, 2, 3, 4].map((m) => (
              <button key={m} className={mult === m ? 'is-active' : ''} onClick={() => setMult(m)}>
                {m}×
              </button>
            ))}
          </div>
          {format === 'jpg' && (
            <>
              <label className="field-label">Quality {quality}</label>
              <input type="range" className="slider" min={30} max={100} value={quality} style={{ ['--pct' as string]: `${((quality - 30) / 70) * 100}%` }} onChange={(e) => setQuality(Number(e.target.value))} />
            </>
          )}
          {format === 'png' && <Toggle label="Transparent background" checked={transparent} onChange={setTransparent} />}
          {multi && (
            <>
              <label className="field-label">Pages</label>
              <div className="seg">
                <button className={which === 'all' ? 'is-active' : ''} onClick={() => setWhich('all')}>
                  All pages ({editor.doc.pages.length})
                </button>
                <button className={which === 'current' ? 'is-active' : ''} onClick={() => setWhich('current')}>
                  Current page
                </button>
              </div>
            </>
          )}
          <button className="btn btn-primary btn-block" onClick={() => void run(close)} disabled={!!busy}>
            {busy ? (
              <>
                <Spinner /> {busy}
              </>
            ) : (
              'Download'
            )}
          </button>
        </div>
      )}
    </Popover>
  )
}

export function ResizeDialog({ editor, onClose }: { editor: Editor; onClose: () => void }) {
  const [w, setW] = useState(editor.doc.width)
  const [h, setH] = useState(editor.doc.height)
  const [scale, setScale] = useState(true)
  const [busy, setBusy] = useState(false)
  return (
    <Modal onClose={onClose} width={520}>
      <h3 className="modal-title">Resize design</h3>
      <div className="resize-custom">
        <NumberField label="Width" value={w} min={16} max={8000} suffix="px" onCommit={setW} />
        <span className="muted">×</span>
        <NumberField label="Height" value={h} min={16} max={8000} suffix="px" onCommit={setH} />
        <button className="icon-btn" onClick={() => [setW(h), setH(w)]} aria-label="Swap width and height" data-tip="Swap">
          <ChevronDown size={16} style={{ transform: 'rotate(90deg)' }} />
        </button>
      </div>
      <div className="preset-list">
        {SIZE_PRESETS.map((p) => (
          <button key={p.id} className={`preset-row ${p.width === w && p.height === h ? 'is-active' : ''}`} onClick={() => [setW(p.width), setH(p.height)]}>
            <span>{p.label}</span>
            <span className="muted">
              {p.width} × {p.height}
            </span>
          </button>
        ))}
      </div>
      <Toggle label="Scale content to fit the new size" checked={scale} onChange={setScale} />
      <div className="modal-actions">
        <button className="btn" onClick={onClose}>
          Cancel
        </button>
        <button
          className="btn btn-primary"
          disabled={busy || (w === editor.doc.width && h === editor.doc.height)}
          onClick={async () => {
            setBusy(true)
            await editor.resizeDesign(w, h, scale)
            onClose()
          }}
        >
          Resize
        </button>
      </div>
    </Modal>
  )
}
