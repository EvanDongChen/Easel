import type { Point } from 'fabric'
import type { Editor } from '../editor/Editor'
import type { LineSettings } from '../editor/shapes'
import { getAssetUrl } from '../lib/storage'

export type DragData =
  | { type: 'shape'; id: string }
  | { type: 'line'; settings: Omit<LineSettings, 'length'> }
  | { type: 'text'; preset: 'heading' | 'subheading' | 'body' }
  | { type: 'asset'; id: string }

export const DRAG_MIME = 'application/x-easel'

export function dragPayload(e: React.DragEvent, data: DragData) {
  e.dataTransfer.setData(DRAG_MIME, JSON.stringify(data))
  e.dataTransfer.effectAllowed = 'copy'
}

/** Adds a dragged side-panel item at the drop point. Returns false if the drop wasn't ours. */
export async function handleDrop(editor: Editor, raw: string, at: Point) {
  let data: DragData
  try {
    data = JSON.parse(raw)
  } catch {
    return false
  }
  if (data.type === 'shape') editor.addShape(data.id, at)
  else if (data.type === 'line') editor.addLine(data.settings, at)
  else if (data.type === 'text') {
    const t = await editor.addText(data.preset, at)
    t.exitEditing()
  } else if (data.type === 'asset') {
    const url = await getAssetUrl(data.id)
    if (url) await editor.addImage(data.id, url, at)
  }
  return true
}
