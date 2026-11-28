import { useEffect, useRef, useState } from 'react'
import {
  Eraser,
  FileText,
  Image as ImageIcon,
  LayoutTemplate,
  MonitorPlay,
  MoreHorizontal,
  Plus,
  Presentation,
  Printer,
  Ruler,
  Smartphone,
  Square,
  Clapperboard,
} from 'lucide-react'
import { SIZE_PRESETS, type SizePreset } from '../lib/presets'
import { deleteDesign, listDesigns, loadDesign, newDesign, putAsset, renameDesign, saveDesign } from '../lib/storage'
import type { DesignMeta } from '../lib/types'
import { uid } from '../lib/types'
import { ConfirmModal, Modal, NumberField, Popover, toast } from './ui'
import { PENDING_KEY, type PendingAction } from './EditorPage'
import { Logo } from './Logo'

const QUICK: { preset: string; icon: React.ReactNode; color: string }[] = [
  { preset: 'ig-post', icon: <Smartphone size={22} />, color: '#ff5d8f' },
  { preset: 'ig-square', icon: <Square size={22} />, color: '#ff8a3d' },
  { preset: 'story', icon: <MonitorPlay size={22} />, color: '#9b5de5' },
  { preset: 'presentation', icon: <Presentation size={22} />, color: '#f15bb5' },
  { preset: 'yt-thumb', icon: <Clapperboard size={22} />, color: '#ef476f' },
  { preset: 'poster', icon: <LayoutTemplate size={22} />, color: '#00bbf9' },
  { preset: 'flyer', icon: <Printer size={22} />, color: '#06d6a0' },
  { preset: 'a4', icon: <FileText size={22} />, color: '#3a86ff' },
]

async function create(w: number, h: number, name?: string) {
  const d = newDesign(w, h, name)
  await saveDesign(d)
  location.hash = `#/d/${d.id}`
}

export function Home() {
  const [designs, setDesigns] = useState<DesignMeta[] | null>(null)
  const [createOpen, setCreateOpen] = useState(location.hash.includes('new=1'))
  const [confirmDel, setConfirmDel] = useState<DesignMeta | null>(null)
  const [renaming, setRenaming] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const refresh = () => void listDesigns().then(setDesigns)
  useEffect(refresh, [])

  const removeBgFlow = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      toast('Please choose an image file', 'error')
      return
    }
    const { meta } = await putAsset(file, file.name, 'upload')
    const d = newDesign(meta.width, meta.height, file.name.replace(/\.[^.]+$/, '') || 'Background removal')
    d.pages[0].background = 'transparent'
    await saveDesign(d)
    const pending: PendingAction = { asset: meta.id, removeBg: true }
    sessionStorage.setItem(PENDING_KEY(d.id), JSON.stringify(pending))
    location.hash = `#/d/${d.id}`
  }

  return (
    <div className="home">
      <header className="home-head">
        <Logo />
        <button className="btn btn-primary" onClick={() => setCreateOpen(true)}>
          <Plus size={18} /> Create a design
        </button>
      </header>
      <section className="hero">
        <h1>What will you design today?</h1>
        <div className="quick-row">
          {QUICK.map((q) => {
            const p = SIZE_PRESETS.find((s) => s.id === q.preset)!
            return (
              <button key={q.preset} className="quick" onClick={() => void create(p.width, p.height)}>
                <span className="quick-icon" style={{ background: q.color }}>
                  {q.icon}
                </span>
                <span>{p.id === 'ig-square' ? 'Square Post' : p.label.replace(/ \(.*\)/, '')}</span>
              </button>
            )
          })}
          <button className="quick" onClick={() => setCreateOpen(true)}>
            <span className="quick-icon" style={{ background: '#4b4f63' }}>
              <Ruler size={22} />
            </span>
            <span>Custom size</span>
          </button>
        </div>
      </section>

      <section className="home-section">
        <div
          className="tool-card"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault()
            const f = e.dataTransfer.files[0]
            if (f) void removeBgFlow(f)
          }}
        >
          <div className="tool-art">
            <Eraser size={30} />
          </div>
          <div>
            <h3>Remove a background</h3>
            <p className="muted">Drop a photo here or choose one. It’s cut out on your computer: free, unlimited, and private.</p>
          </div>
          <button className="btn btn-primary" onClick={() => fileRef.current?.click()}>
            <ImageIcon size={18} /> Choose photo
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) void removeBgFlow(f)
              e.target.value = ''
            }}
          />
        </div>
      </section>

      <section className="home-section">
        <h2>Recent designs</h2>
        {designs && designs.length === 0 && (
          <div className="empty-recents">
            <p>Nothing here yet. Pick a size above to start your first design.</p>
          </div>
        )}
        <div className="recent-grid">
          {designs?.map((d) => (
            <div key={d.id} className="recent">
              <a className="recent-thumb" href={`#/d/${d.id}`}>
                {d.thumb ? <img src={d.thumb} alt="" /> : <span className="recent-blank" style={{ aspectRatio: `${d.width} / ${d.height}` }} />}
              </a>
              <div className="recent-meta">
                {renaming === d.id ? (
                  <input
                    className="rename-input"
                    defaultValue={d.name}
                    autoFocus
                    onFocus={(e) => e.target.select()}
                    onBlur={async (e) => {
                      const v = e.target.value.trim()
                      setRenaming(null)
                      if (v && v !== d.name) {
                        await renameDesign(d.id, v)
                        refresh()
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') (e.target as HTMLInputElement).blur()
                      if (e.key === 'Escape') setRenaming(null)
                    }}
                  />
                ) : (
                  <a href={`#/d/${d.id}`} className="recent-name">
                    {d.name}
                  </a>
                )}
                <span className="muted small">
                  {d.width} × {d.height} · {timeAgo(d.updatedAt)}
                </span>
              </div>
              <Popover
                align="right"
                width={180}
                className="recent-menu"
                trigger={(open, toggle) => (
                  <button className={`icon-btn sm ${open ? 'is-active' : ''}`} onClick={toggle} aria-label="Design options">
                    <MoreHorizontal size={16} />
                  </button>
                )}
              >
                {(close) => (
                  <div className="menu-list">
                    <button
                      onClick={() => {
                        close()
                        setRenaming(d.id)
                      }}
                    >
                      Rename
                    </button>
                    <button
                      onClick={async () => {
                        close()
                        const full = await loadDesign(d.id)
                        if (!full) return
                        full.id = uid()
                        full.name = `Copy of ${full.name}`
                        await saveDesign(full, d.thumb)
                        refresh()
                      }}
                    >
                      Make a copy
                    </button>
                    <button
                      className="danger"
                      onClick={() => {
                        close()
                        setConfirmDel(d)
                      }}
                    >
                      Delete
                    </button>
                  </div>
                )}
              </Popover>
            </div>
          ))}
        </div>
      </section>
      {createOpen && <CreateModal onClose={() => setCreateOpen(false)} />}
      {confirmDel && (
        <ConfirmModal
          title={`Delete “${confirmDel.name}”?`}
          body="It will be removed from this computer. This can't be undone."
          confirm="Delete"
          danger
          onConfirm={async () => {
            await deleteDesign(confirmDel.id)
            refresh()
          }}
          onClose={() => setConfirmDel(null)}
        />
      )}
    </div>
  )
}

function CreateModal({ onClose }: { onClose: () => void }) {
  const [w, setW] = useState(1080)
  const [h, setH] = useState(1080)
  const groups = [...new Set(SIZE_PRESETS.map((p) => p.group))]
  const pick = (p: SizePreset) => void create(p.width, p.height)
  return (
    <Modal onClose={onClose} width={640}>
      <h3 className="modal-title">Create a design</h3>
      <div className="resize-custom">
        <NumberField label="Width" value={w} min={16} max={8000} suffix="px" onCommit={setW} />
        <span className="muted">×</span>
        <NumberField label="Height" value={h} min={16} max={8000} suffix="px" onCommit={setH} />
        <button className="btn btn-primary" onClick={() => void create(w, h)}>
          Create custom size
        </button>
      </div>
      <div className="create-groups">
        {groups.map((g) => (
          <div key={g}>
            <div className="section-title">{g}</div>
            {SIZE_PRESETS.filter((p) => p.group === g).map((p) => (
              <button key={p.id} className="preset-row" onClick={() => pick(p)}>
                <span className="preset-shape" style={{ aspectRatio: `${p.width} / ${p.height}` }} />
                <span>{p.label}</span>
                <span className="muted">
                  {p.width} × {p.height}
                </span>
              </button>
            ))}
          </div>
        ))}
      </div>
    </Modal>
  )
}

function timeAgo(t: number) {
  const s = (Date.now() - t) / 1000
  if (s < 60) return 'just now'
  if (s < 3600) return `${Math.floor(s / 60)} min ago`
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`
  if (s < 86400 * 30) return `${Math.floor(s / 86400)} d ago`
  return new Date(t).toLocaleDateString()
}
