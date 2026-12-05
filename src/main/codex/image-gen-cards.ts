// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ActionCard } from '@shared/protocol'
import type { ItemCompletion } from './cards'
import { dropUnknown } from './server/known-wire'
import type { ThreadItem } from './server/protocol/v2/ThreadItem'

type ImageGenItem = Extract<ThreadItem, { type: 'imageGeneration' }>

const PROMPT_CHARS = 160

export function imageGenCard(item: ImageGenItem): ActionCard {
  const prompt = item.revisedPrompt?.replace(/\s+/g, ' ').trim() ?? ''
  return {
    id: item.id,
    kind: 'other',
    name: 'Image',
    tool: 'ImageGeneration',
    subtitle: prompt.length > PROMPT_CHARS ? `${prompt.slice(0, PROMPT_CHARS - 1)}…` : prompt,
    destructive: false,
    status: 'running'
  }
}

export function imageGenCompletion(item: ImageGenItem): ItemCompletion {
  const actionId = item.id
  if (item.failure) return { actionId, status: 'error', resultLabel: 'Image limit reached', output: '' }
  switch (item.status) {
    case 'inProgress':
      return { actionId, status: 'running', output: '' }
    case 'failed':
      return { actionId, status: 'error', resultLabel: 'Image failed', output: '' }
    case 'completed': {
      if (item.savedPath) return { actionId, status: 'done', output: item.savedPath }
      const image = 'result' in item && item.result ? `data:image/png;base64,${item.result}` : undefined
      return image
        ? { actionId, status: 'done', output: '', images: [image] }
        : { actionId, status: 'done', resultLabel: "Image can't be shown", output: '' }
    }
    default:
      dropUnknown('ImageGeneration status', item.status)
      return { actionId, status: 'running', output: '' }
  }
}
