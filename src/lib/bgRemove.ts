export type BgProgress = { stage: 'download' | 'process'; pct: number }

/**
 * Removes the background of an image entirely on this machine.
 * The first run downloads the segmentation model (~40 MB) and the browser caches it.
 */
export async function removeImageBackground(
  input: Blob,
  onProgress?: (p: BgProgress) => void,
): Promise<Blob> {
  const { removeBackground } = await import('@imgly/background-removal')
  onProgress?.({ stage: 'download', pct: 0 })
  return removeBackground(input, {
    model: 'isnet_fp16',
    output: { format: 'image/png', quality: 1 },
    progress: (key, current, total) => {
      if (key.startsWith('fetch')) {
        onProgress?.({ stage: 'download', pct: total ? current / total : 0 })
      } else {
        onProgress?.({ stage: 'process', pct: total ? current / total : 0 })
      }
    },
  })
}
