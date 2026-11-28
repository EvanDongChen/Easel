import { useEffect, useState } from 'react'
import { ChevronUp, Maximize, Plus, Rows3 } from 'lucide-react'
import type { Editor } from '../editor/Editor'
import { pageThumb } from '../editor/render'
import { Popover } from './ui'

export function BottomBar(props: { editor: Editor; pagesOpen: boolean; setPagesOpen: (v: boolean) => void }) {
  const { editor } = props
  const pct = Math.round(editor.zoom * 100)
  // Logarithmic slider so both 10% and 400% are reachable.
  const toSlider = (z: number) => Math.round((Math.log(z / 0.1) / Math.log(50)) * 100)
  const fromSlider = (v: number) => 0.1 * Math.pow(50, v / 100)
  return (
    <footer className="bottom-bar">
      <button className={`bb-btn ${props.pagesOpen ? 'is-active' : ''}`} onClick={() => props.setPagesOpen(!props.pagesOpen)}>
        <Rows3 size={16} /> Pages
        <span className="bb-count">
          {editor.pageIndex + 1} / {editor.doc.pages.length}
        </span>
        <ChevronUp size={14} className={props.pagesOpen ? 'flip' : ''} />
      </button>
      <span className="bb-hint">Ctrl+scroll to zoom · Space+drag to pan</span>
      <div className="bb-zoom">
        <input
          type="range"
          className="slider"
          min={0}
          max={100}
          value={toSlider(editor.zoom)}
          style={{ ['--pct' as string]: `${toSlider(editor.zoom)}%` }}
          onChange={(e) => editor.setZoom(fromSlider(Number(e.target.value)))}
          aria-label="Zoom"
        />
        <Popover
          align="right"
          width={150}
          className="zoom-pop"
          trigger={(open, toggle) => (
            <button className={`bb-btn zoom-pct ${open ? 'is-active' : ''}`} onClick={toggle}>
              {pct}%
            </button>
          )}
        >
          {(close) => (
            <div className="menu-list">
              {[300, 200, 125, 100, 75, 50, 25].map((z) => (
                <button
                  key={z}
                  onClick={() => {
                    editor.setZoom(z / 100)
                    close()
                  }}
                >
                  {z}%
                </button>
              ))}
              <button
                onClick={() => {
                  editor.fit()
                  close()
                }}
              >
                Fit to screen
              </button>
            </div>
          )}
        </Popover>
        <button className="bb-btn" onClick={() => editor.fit()} aria-label="Fit to screen" data-tip="Fit  Ctrl+0">
          <Maximize size={16} />
        </button>
      </div>
    </footer>
  )
}

/** Horizontal strip of page thumbnails. */
export function PageStrip({ editor }: { editor: Editor }) {
  const [thumbs, setThumbs] = useState<Record<string, string>>({})
  const v = editor.version
  useEffect(() => {
    let cancelled = false
    const t = window.setTimeout(async () => {
      editor.syncPage()
      const out: Record<string, string> = {}
      for (const p of editor.doc.pages) {
        try {
          out[p.id] = await pageThumb(editor.doc, p, 220)
        } catch {
          /* skip broken page */
        }
        if (cancelled) return
      }
      setThumbs(out)
    }, 500)
    return () => {
      cancelled = true
      window.clearTimeout(t)
    }
  }, [editor, v])
  const ratio = editor.doc.width / editor.doc.height
  return (
    <div className="page-strip">
      {editor.doc.pages.map((p, i) => (
        <button
          key={p.id}
          className={`strip-page ${i === editor.pageIndex ? 'is-active' : ''}`}
          onClick={() => void editor.goToPage(i)}
          style={{ aspectRatio: String(ratio) }}
          title={`Page ${i + 1}`}
        >
          {thumbs[p.id] ? <img src={thumbs[p.id]} alt="" /> : <span className="strip-blank" style={{ background: p.background }} />}
          <span className="strip-num">{i + 1}</span>
        </button>
      ))}
      <button className="strip-add" onClick={() => void editor.addPage(editor.doc.pages.length - 1)} style={{ aspectRatio: String(ratio) }} aria-label="Add page">
        <Plus size={20} />
      </button>
    </div>
  )
}
