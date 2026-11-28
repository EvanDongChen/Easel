/// <reference lib="webworker" />
import { removeBackground } from '@imgly/background-removal'

// Runs the segmentation model off the main thread so the editor never freezes.
self.onmessage = async (e: MessageEvent<{ blob: Blob }>) => {
  try {
    const out = await removeBackground(e.data.blob, {
      model: 'isnet_fp16',
      output: { format: 'image/png', quality: 1 },
      progress: (key, current, total) => self.postMessage({ type: 'progress', key, current, total }),
    })
    self.postMessage({ type: 'done', blob: out })
  } catch (err) {
    self.postMessage({ type: 'error', message: err instanceof Error ? err.message : String(err) })
  }
}
