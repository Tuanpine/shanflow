// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { BrowserBox, BrowserImage, PromptImage } from '@shared/protocol'
import type { Rect } from '../hostLayout'
import type { MarkShot } from './marks'

const MK = '#DB3A78'
const MK_SOFT = 'rgba(219, 58, 120, 0.10)'
const PIN = 20
const JPEG_QUALITY = 0.85

export interface DrawnMark {
  n: number
  area: boolean
  box: BrowserBox
}

export function markToImage(box: BrowserBox, shot: Pick<MarkShot, 'scroll' | 'cssW'>, imageWidth: number): Rect {
  const k = imageWidth / shot.cssW
  return { x: (box.x - shot.scroll.x) * k, y: (box.y - shot.scroll.y) * k, width: box.width * k, height: box.height * k }
}

const raw = (image: BrowserImage): PromptImage => ({ mediaType: 'image/jpeg', data: image.jpeg })

export async function composeShot(image: BrowserImage, shot: MarkShot, marks: readonly DrawnMark[]): Promise<PromptImage> {
  const canvas = typeof createImageBitmap === 'function' ? document.createElement('canvas') : null
  const ctx = canvas?.getContext('2d')
  if (!canvas || !ctx) return raw(image)
  canvas.width = image.width
  canvas.height = image.height
  const bytes = Uint8Array.from(atob(image.jpeg), (c) => c.charCodeAt(0))
  const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/jpeg' }))
  ctx.drawImage(bitmap, 0, 0, image.width, image.height)
  const k = image.width / shot.cssW
  for (const m of marks) drawMark(ctx, markToImage(m.box, shot, image.width), m, k)
  const data = canvas.toDataURL('image/jpeg', JPEG_QUALITY).split(',')[1]
  return data ? { mediaType: 'image/jpeg', data } : raw(image)
}

function drawMark(ctx: CanvasRenderingContext2D, r: Rect, m: DrawnMark, k: number): void {
  if (m.area) {
    ctx.fillStyle = MK_SOFT
    ctx.fillRect(r.x, r.y, r.width, r.height)
  }
  ctx.lineWidth = k
  ctx.strokeStyle = '#ffffff'
  ctx.strokeRect(r.x - 1.5 * k, r.y - 1.5 * k, r.width + 3 * k, r.height + 3 * k)
  ctx.lineWidth = 2 * k
  ctx.strokeStyle = MK
  ctx.strokeRect(r.x, r.y, r.width, r.height)
  const radius = (PIN / 2) * k
  ctx.beginPath()
  ctx.arc(r.x, r.y, radius, 0, Math.PI * 2)
  ctx.fillStyle = MK
  ctx.fill()
  ctx.lineWidth = 2 * k
  ctx.strokeStyle = '#ffffff'
  ctx.stroke()
  ctx.fillStyle = '#ffffff'
  ctx.font = `700 ${10.5 * k}px system-ui, sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(String(m.n), r.x, r.y + 0.5 * k)
}
