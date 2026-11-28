import { useCallback, useEffect, useRef, useState } from 'react'
import type { FabricImage } from 'fabric'
import { Editor } from '../editor/Editor'
import { pageThumb } from '../editor/render'
import { deleteDesign, getAssetUrl, loadDesign, saveDesign } from '../lib/storage'
import type { DesignDoc } from '../lib/types'
import { uid } from '../lib/types'
import { injectFontStylesheet } from '../lib/fonts'
import { DRAG_MIME, handleDrop } from '../panels/drag'
import { storeUploads } from '../panels/UploadsPanel'
import { runRemoveBackground } from '../panels/EditImagePanel'
import { Rail, SidePanel, panelFits, type PanelState, type Tab } from './SidePanel'
import { ContextToolbar } from './ContextToolbar'
import { ContextMenu, FloatingMenu, PageChrome } from './CanvasOverlays'
import { BottomBar, PageStrip } from './BottomBar'
import { TopBar, type SaveState } from './TopBar'
import { CropDialog } from './CropDialog'
import { Spinner, toast, useEditor } from './ui'

export const PENDING_KEY = (id: string) => `easel:pending:${id}`
export type PendingAction = { asset: string; removeBg?: boolean }

export function EditorPage({ id }: { id: string }) {
  const [doc, setDoc] = useState<DesignDoc | null | 'missing'>(null)
  useEffect(() => {
    injectFontStylesheet()
    loadDesign(id).then((d) => setDoc(d ?? 'missing'))
  }, [id])
  if (doc === null)
    return (
      <div className="full-center">
        <Spinner size={28} />
      </div>
    )
  if (doc === 'missing')
    return (
      <div className="full-center">
        <h2>This design doesn’t exist on this computer.</h2>
        <a className="btn btn-primary" href="#/">
          Back to home
        </a>
      </div>
    )
  return <EditorShell doc={doc} />
}

function EditorShell({ doc }: { doc: DesignDoc }) {
  const hostRef = useRef<HTMLDivElement>(null)
  const [editor, setEditor] = useState<Editor | null>(null)
  const [saveState, setSaveState] = useState<SaveState>('saved')
  const [panel, setPanelRaw] = useState<PanelState>({ type: 'tab', tab: 'design' })
  const [lastTab, setLastTab] = useState<Tab>('design')
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null)
  const [cropImg, setCropImg] = useState<FabricImage | null>(null)
  const [pagesOpen, setPagesOpen] = useState(false)
  const [dropping, setDropping] = useState(false)
  const saveTimer = useRef<number | undefined>(undefined)
  useEditor(editor)

  const save = useCallback(async (ed: Editor) => {
    window.clearTimeout(saveTimer.current)
    saveTimer.current = undefined
    setSaveState('saving')
    try {
      ed.syncPage()
      let thumb: string | undefined
      try {
        thumb = await pageThumb(ed.doc, ed.doc.pages[0], 480)
      } catch {
        thumb = undefined
      }
      await saveDesign(ed.doc, thumb)
      setSaveState(saveTimer.current === undefined ? 'saved' : 'dirty')
    } catch (err) {
      console.error(err)
      setSaveState('error')
    }
  }, [])

  // Create the editor on a fresh <canvas> so React's double-mount in dev is harmless.
  useEffect(() => {
    const host = hostRef.current!
    const el = document.createElement('canvas')
    host.prepend(el)
    const ed = new Editor(el, host, doc)
    let alive = true
    ed.onDirty = () => {
      setSaveState('dirty')
      window.clearTimeout(saveTimer.current)
      saveTimer.current = window.setTimeout(() => void save(ed), 900)
    }
    ed.onContextMenu = (x, y) => setMenu({ x, y })
    ed.onPasteFiles = async (files) => {
      const stored = await storeUploads(files)
      for (const s of stored) await ed.addImage(s.meta.id, s.url)
    }
    void ed.init().then(async () => {
      if (!alive) return
      setEditor(ed)
      const raw = sessionStorage.getItem(PENDING_KEY(doc.id))
      if (raw) {
        sessionStorage.removeItem(PENDING_KEY(doc.id))
        const p = JSON.parse(raw) as PendingAction
        const url = await getAssetUrl(p.asset)
        if (url) {
          const img = await ed.addImage(p.asset, url, undefined, true)
          if (p.removeBg) {
            setPanelRaw({ type: 'image' })
            await runRemoveBackground(ed, img)
          }
        }
      }
    })
    const beforeUnload = (e: BeforeUnloadEvent) => {
      if (saveTimer.current !== undefined) {
        void save(ed)
        e.preventDefault()
      }
    }
    window.addEventListener('beforeunload', beforeUnload)
    return () => {
      alive = false
      window.removeEventListener('beforeunload', beforeUnload)
      if (saveTimer.current !== undefined) void save(ed)
      const wrapper = ed.canvas.wrapperEl
      void ed.dispose().then(() => wrapper?.remove())
      setEditor(null)
    }
  }, [doc, save])

  const setPanel = (p: PanelState) => {
    if (p.type === 'tab') setLastTab(p.tab)
    setPanelRaw(p)
  }
  // Selection-specific panels fall back to the last tab when they stop applying.
  const effectivePanel: PanelState = editor && !panelFits(panel, editor) ? { type: 'tab', tab: lastTab } : panel
  const openPanel = (p: PanelState) => {
    const same =
      effectivePanel.type === p.type &&
      (p.type !== 'color' || (effectivePanel.type === 'color' && effectivePanel.target === p.target))
    setPanel(same ? { type: 'tab', tab: lastTab } : p)
  }

  const onDrop = async (e: React.DragEvent) => {
    e.preventDefault()
    setDropping(false)
    if (!editor) return
    const at = editor.clientToScene(e.clientX, e.clientY)
    const raw = e.dataTransfer.getData(DRAG_MIME)
    if (raw) {
      await handleDrop(editor, raw, at)
      return
    }
    const files = [...e.dataTransfer.files]
    if (files.length) {
      const stored = await storeUploads(files)
      for (let i = 0; i < stored.length; i++) {
        const p = at.add({ x: i * 30, y: i * 30 } as typeof at)
        await editor.addImage(stored[i].meta.id, stored[i].url, p)
      }
    }
  }

  const goHome = async () => {
    if (editor) await save(editor)
    location.hash = '#/'
  }

  return (
    <div className="editor">
      {editor ? (
        <TopBar
          editor={editor}
          saveState={saveState}
          onHome={() => void goHome()}
          onRename={(name) => {
            editor.doc.name = name
            void save(editor)
          }}
          onNew={() => {
            void save(editor).then(() => (location.hash = '#/?new=1'))
          }}
          onCopy={async () => {
            await save(editor)
            const copy: DesignDoc = JSON.parse(JSON.stringify(editor.doc))
            copy.id = uid()
            copy.name = `Copy of ${editor.doc.name}`
            copy.createdAt = Date.now()
            await saveDesign(copy, await pageThumb(copy, copy.pages[0], 480).catch(() => undefined))
            toast('Copy created')
            location.hash = `#/d/${copy.id}`
          }}
          onDelete={async () => {
            window.clearTimeout(saveTimer.current)
            saveTimer.current = undefined
            await deleteDesign(editor.doc.id)
            location.hash = '#/'
          }}
        />
      ) : (
        <header className="top-bar" />
      )}
      <div className="editor-main">
        <Rail panel={effectivePanel} lastTab={lastTab} setPanel={setPanel} />
        {editor && <SidePanel editor={editor} panel={effectivePanel} lastTab={lastTab} setPanel={setPanel} />}
        <div className="workspace">
          <div className="toolbar-row">
            {editor && <ContextToolbar editor={editor} panel={effectivePanel} openPanel={openPanel} onCrop={setCropImg} />}
          </div>
          <div
            className={`canvas-host ${dropping ? 'is-dropping' : ''} ${editor?.canvas.isDrawingMode ? 'is-drawing' : ''}`}
            ref={hostRef}
            onDragOver={(e) => {
              if (e.dataTransfer.types.includes(DRAG_MIME) || e.dataTransfer.types.includes('Files')) {
                e.preventDefault()
                e.dataTransfer.dropEffect = 'copy'
                setDropping(true)
              }
            }}
            onDragLeave={(e) => {
              if (!(e.currentTarget as HTMLElement).contains(e.relatedTarget as Node)) setDropping(false)
            }}
            onDrop={(e) => void onDrop(e)}
          >
            {editor && <PageChrome editor={editor} />}
            {editor && !menu && <FloatingMenu editor={editor} onMore={(x, y) => setMenu({ x, y })} />}
          </div>
          {editor && pagesOpen && <PageStrip editor={editor} />}
          {editor && <BottomBar editor={editor} pagesOpen={pagesOpen} setPagesOpen={setPagesOpen} />}
        </div>
      </div>
      {editor && menu && <ContextMenu editor={editor} x={menu.x} y={menu.y} onClose={() => setMenu(null)} openPanel={openPanel} />}
      {editor && cropImg && <CropDialog editor={editor} img={cropImg} onClose={() => setCropImg(null)} />}
    </div>
  )
}
