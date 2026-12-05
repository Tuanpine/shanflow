// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { FrameContentBlock } from '../history/transcript-frame'

export function imageDataUrl(block: FrameContentBlock | undefined): string | undefined {
  if (block?.type !== 'image' || block.source?.type !== 'base64' || typeof block.source.data !== 'string') return undefined
  return `data:${block.source.media_type || 'image/png'};base64,${block.source.data}`
}

export function imageDataUrls(content: unknown): string[] {
  if (!Array.isArray(content)) return []
  return (content as FrameContentBlock[]).map(imageDataUrl).filter((u): u is string => u !== undefined)
}
