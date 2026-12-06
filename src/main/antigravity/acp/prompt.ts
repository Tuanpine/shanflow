// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { PromptImage } from '@shared/protocol'
import type { ContentBlock } from './wire/types'

export interface PromptInput {
  text: string
  images: readonly PromptImage[]
  carry: string | undefined
  takesImages: boolean
}

export interface PromptBlocks {
  blocks: ContentBlock[]
  imagesLeftOut: boolean
}

export function promptBlocks(input: PromptInput): PromptBlocks {
  const images = input.takesImages ? input.images.map((i): ContentBlock => ({ type: 'image', data: i.data, mimeType: i.mediaType })) : []
  const blocks: ContentBlock[] = [
    ...(input.carry ? [{ type: 'text' as const, text: input.carry }] : []),
    ...(input.text ? [{ type: 'text' as const, text: input.text }] : []),
    ...images
  ]
  return { blocks, imagesLeftOut: !input.takesImages && input.images.length > 0 }
}
