import { useCallback, useEffect, useRef, useState } from 'react'
import { CloudUpload, Trash2 } from 'lucide-react'
import type { Editor } from '../editor/Editor'
import { deleteAsset, getAssetUrl, listAssets, putAsset } from '../lib/storage'
import type { AssetMeta } from '../lib/types'
import { toast } from '../components/ui'
import { dragPayload } from './drag'

const listeners = new Set<() => void>()
export const uploadsChanged = () => listeners.forEach((f) => f())

/** Stores image files as uploads and returns them in order. */
export async function storeUploads(files: File[]) {
  const out: { meta: AssetMeta; url: string }[] = []
  for (const f of files) {
    if (!f.type.startsWith('image/')) {
      toast(`${f.name} isn't an image`, 'error')
      continue
    }
    try {
      out.push(await putAsset(f, f.name, 'upload'))
    } catch {
      toast(`Couldn't read ${f.name}`, 'error')
    }
  }
  uploadsChanged()
  return out
}

export function UploadsPanel({ editor }: { editor: Editor }) {
  const [items, setItems] = useState<AssetMeta[] | null>(null)
  const [over, setOver] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const refresh = useCallback(() => void listAssets('upload').then(setItems), [])
  useEffect(() => {
    refresh()
    listeners.add(refresh)
    return () => {
      listeners.delete(refresh)
    }
  }, [refresh])

  const add = async (a: AssetMeta) => {
    const url = await getAssetUrl(a.id)
    if (url) await editor.addImage(a.id, url)
  }

  const onFiles = async (files: File[]) => {
    const stored = await storeUploads(files)
    // Like dropping straight onto the page: the first upload is added to the design.
    if (stored.length === 1) await editor.addImage(stored[0].meta.id, stored[0].url)
  }

  return (
    <div
      className={`uploads ${over ? 'is-over' : ''}`}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes('Files')) {
          e.preventDefault()
          setOver(true)
        }
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault()
        setOver(false)
        void onFiles([...e.dataTransfer.files])
      }}
    >
      <button className="btn btn-primary btn-block" onClick={() => input.current?.click()}>
        <CloudUpload size={18} /> Upload files
      </button>
      <input
        ref={input}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => {
          void onFiles([...(e.target.files ?? [])])
          e.target.value = ''
        }}
      />
      <p className="muted small center">Drop images here, onto the page, or paste them with Ctrl+V.</p>
      {items && items.length === 0 && (
        <div className="empty-state">
          <CloudUpload size={36} />
          <p>Your uploads will appear here. They stay on this computer.</p>
        </div>
      )}
      <div className="upload-grid">
        {items?.map((a) => (
          <div key={a.id} className="upload-item">
            <button
              className="upload-thumb"
              onClick={() => void add(a)}
              draggable
              onDragStart={(e) => dragPayload(e, { type: 'asset', id: a.id })}
              title={a.name}
            >
              <img src={a.thumb} alt={a.name} draggable={false} />
            </button>
            <button
              className="upload-del"
              aria-label={`Remove ${a.name} from uploads`}
              data-tip="Remove from uploads"
              onClick={async () => {
                await deleteAsset(a.id)
                refresh()
              }}
            >
              <Trash2 size={14} />
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}
