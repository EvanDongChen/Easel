export interface PageData {
  id: string
  background: string
  /** Serialized fabric objects, in page coordinates (page origin at 0,0). */
  objects: Record<string, unknown>[]
}

export interface DesignDoc {
  id: string
  name: string
  width: number
  height: number
  pages: PageData[]
  createdAt: number
  updatedAt: number
}

export interface DesignMeta {
  id: string
  name: string
  width: number
  height: number
  updatedAt: number
  thumb?: string
}

export interface AssetMeta {
  id: string
  name: string
  width: number
  height: number
  createdAt: number
  /** Uploads appear in the Uploads panel; generated assets (cut-outs, crops) do not. */
  kind: 'upload' | 'generated'
  thumb?: string
}

export const uid = () =>
  Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4)
