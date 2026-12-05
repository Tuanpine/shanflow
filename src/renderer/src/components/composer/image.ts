// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { PromptImage } from '@shared/protocol'

export interface Attachment {
  id: string
  name: string
  url: string
  mediaType: string
  data: string
  width?: number | undefined
  height?: number | undefined
}

let attachUid = 0

export function attachmentFromImage(img: PromptImage): Attachment {
  return {
    id: `a${++attachUid}`,
    name: 'image',
    url: `data:${img.mediaType};base64,${img.data}`,
    mediaType: img.mediaType,
    data: img.data
  }
}

const MAX_EDGE = 1568

export async function readImage(file: File): Promise<Attachment | null> {
  try {
    const bmp = await createImageBitmap(file)
    const scale = Math.min(1, MAX_EDGE / Math.max(bmp.width, bmp.height) || 1)
    const w = Math.max(1, Math.round(bmp.width * scale))
    const h = Math.max(1, Math.round(bmp.height * scale))
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    if (!ctx) return null
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, w, h)
    ctx.drawImage(bmp, 0, 0, w, h)
    bmp.close?.()
    const out = canvas.toDataURL('image/jpeg', 0.85)
    const data = out.split(',')[1] ?? ''
    if (!data) return null
    return { id: `a${++attachUid}`, name: file.name || 'image', url: out, mediaType: 'image/jpeg', data, width: w, height: h }
  } catch {
    return null
  }
}
