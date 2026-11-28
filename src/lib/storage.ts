import { createStore, del, get, set } from 'idb-keyval'
import type { AssetMeta, DesignDoc, DesignMeta } from './types'
import { uid } from './types'

const designs = createStore('easel-designs', 'designs')
const assets = createStore('easel-assets', 'assets')

// ---------- designs ----------

export async function listDesigns(): Promise<DesignMeta[]> {
  const list = ((await get('index', designs)) as DesignMeta[] | undefined) ?? []
  return [...list].sort((a, b) => b.updatedAt - a.updatedAt)
}

export async function loadDesign(id: string): Promise<DesignDoc | undefined> {
  return get(`doc:${id}`, designs)
}

export async function saveDesign(doc: DesignDoc, thumb?: string): Promise<void> {
  doc.updatedAt = Date.now()
  await set(`doc:${doc.id}`, doc, designs)
  const list = ((await get('index', designs)) as DesignMeta[] | undefined) ?? []
  const prev = list.find((d) => d.id === doc.id)
  const meta: DesignMeta = {
    id: doc.id,
    name: doc.name,
    width: doc.width,
    height: doc.height,
    updatedAt: doc.updatedAt,
    thumb: thumb ?? prev?.thumb,
  }
  await set('index', [meta, ...list.filter((d) => d.id !== doc.id)], designs)
}

export async function deleteDesign(id: string): Promise<void> {
  await del(`doc:${id}`, designs)
  const list = ((await get('index', designs)) as DesignMeta[] | undefined) ?? []
  await set('index', list.filter((d) => d.id !== id), designs)
}

export async function renameDesign(id: string, name: string): Promise<void> {
  const doc = await loadDesign(id)
  if (!doc) return
  doc.name = name
  await saveDesign(doc)
}

export function newDesign(width: number, height: number, name = 'Untitled design'): DesignDoc {
  const now = Date.now()
  return {
    id: uid(),
    name,
    width: Math.round(width),
    height: Math.round(height),
    pages: [{ id: uid(), background: '#ffffff', objects: [] }],
    createdAt: now,
    updatedAt: now,
  }
}

// ---------- assets (images) ----------

const urlCache = new Map<string, string>()

export async function listAssets(kind: AssetMeta['kind'] = 'upload'): Promise<AssetMeta[]> {
  const list = ((await get('index', assets)) as AssetMeta[] | undefined) ?? []
  return list.filter((a) => a.kind === kind).sort((a, b) => b.createdAt - a.createdAt)
}

export async function putAsset(
  blob: Blob,
  name: string,
  kind: AssetMeta['kind'] = 'upload',
): Promise<{ meta: AssetMeta; url: string }> {
  const url = URL.createObjectURL(blob)
  const img = await loadImage(url)
  const meta: AssetMeta = {
    id: uid(),
    name,
    width: img.naturalWidth,
    height: img.naturalHeight,
    createdAt: Date.now(),
    kind,
    thumb: kind === 'upload' ? makeThumb(img, 320) : undefined,
  }
  await set(`blob:${meta.id}`, blob, assets)
  const list = ((await get('index', assets)) as AssetMeta[] | undefined) ?? []
  await set('index', [meta, ...list], assets)
  urlCache.set(meta.id, url)
  return { meta, url }
}

export async function getAssetUrl(id: string): Promise<string | undefined> {
  const cached = urlCache.get(id)
  if (cached) return cached
  const blob = (await get(`blob:${id}`, assets)) as Blob | undefined
  if (!blob) return undefined
  const url = URL.createObjectURL(blob)
  urlCache.set(id, url)
  return url
}

export async function getAssetBlob(id: string): Promise<Blob | undefined> {
  return get(`blob:${id}`, assets)
}

export async function deleteAsset(id: string): Promise<void> {
  // Keep the blob: designs may still reference it. Only remove it from the Uploads list.
  const list = ((await get('index', assets)) as AssetMeta[] | undefined) ?? []
  await set(
    'index',
    list.map((a) => (a.id === id ? { ...a, kind: 'generated' as const, thumb: undefined } : a)),
    assets,
  )
}

// ---------- helpers ----------

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Could not load image'))
    img.src = src
  })
}

export function makeThumb(img: CanvasImageSource & { width: number; height: number }, max: number) {
  const w = (img as HTMLImageElement).naturalWidth || img.width
  const h = (img as HTMLImageElement).naturalHeight || img.height
  const s = Math.min(1, max / Math.max(w, h))
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(w * s))
  c.height = Math.max(1, Math.round(h * s))
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
  return c.toDataURL('image/png')
}
