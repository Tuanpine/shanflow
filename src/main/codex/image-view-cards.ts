// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { resolve } from 'node:path'
import type { ActionCard } from '@shared/protocol'
import { readImageData } from '../allowed-root'
import { classify, label, summarize } from '../tool-format'
import type { ItemCompletion } from './cards'
import type { ThreadItem } from './server/protocol/v2/ThreadItem'

type ImageViewItem = Extract<ThreadItem, { type: 'imageView' }>

export function imageViewCard(item: ImageViewItem, cwd: string): ActionCard {
  return {
    id: item.id,
    kind: classify('Read'),
    name: label('Read'),
    tool: 'Read',
    subtitle: summarize('Read', { file_path: resolve(cwd, item.path) }),
    destructive: false,
    status: 'running'
  }
}

export function imageViewCompletion(item: ImageViewItem, cwd: string): ItemCompletion {
  const image = readImageData(resolve(cwd, item.path))
  return { actionId: item.id, status: 'done', output: '', ...(image ? { images: [image] } : {}) }
}
