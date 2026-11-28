export type BgProgress = { stage: 'download' | 'process'; pct: number }

type Msg =
  | { type: 'progress'; key: string; current: number; total: number }
  | { type: 'done'; blob: Blob }
  | { type: 'error'; message: string }

function report(onProgress: ((p: BgProgress) => void) | undefined, key: string, current: number, total: number) {
  onProgress?.({ stage: key.startsWith('fetch') ? 'download' : 'process', pct: total ? current / total : 0 })
}

function inWorker(input: Blob, onProgress?: (p: BgProgress) => void): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const w = new Worker(new URL('./bgWorker.ts', import.meta.url), { type: 'module' })
    w.onmessage = (e: MessageEvent<Msg>) => {
      const m = e.data
      if (m.type === 'progress') report(onProgress, m.key, m.current, m.total)
      else {
        w.terminate()
        if (m.type === 'done') resolve(m.blob)
        else reject(new Error(m.message))
      }
    }
    w.onerror = (e) => {
      w.terminate()
      reject(new Error(e.message || 'Worker failed'))
    }
    w.postMessage({ blob: input })
  })
}

async function onMainThread(input: Blob, onProgress?: (p: BgProgress) => void): Promise<Blob> {
  const { removeBackground } = await import('@imgly/background-removal')
  return removeBackground(input, {
    model: 'isnet_fp16',
    output: { format: 'image/png', quality: 1 },
    progress: (key, current, total) => report(onProgress, key, current, total),
  })
}

/**
 * Removes the background of an image entirely on this machine.
 * The first run downloads the segmentation model (~40 MB); the browser caches it.
 * Runs in a Web Worker; falls back to the main thread if workers fail.
 */
export async function removeImageBackground(input: Blob, onProgress?: (p: BgProgress) => void): Promise<Blob> {
  onProgress?.({ stage: 'download', pct: 0 })
  try {
    return await inWorker(input, onProgress)
  } catch (err) {
    console.warn('[Easel] background removal worker failed, retrying on main thread', err)
    return onMainThread(input, onProgress)
  }
}
