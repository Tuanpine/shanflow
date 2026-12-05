// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { PromptImage } from '@shared/protocol'
import { textDoc } from './composer-doc'
import { dataUrlToPromptImage } from './format'
import type { QueuedPrompt, ThreadItem } from './types'
import type { StoreGet } from './slices/kit'

type UserItem = Extract<ThreadItem, { role: 'user' }>
export type ReturnedPrompt = Pick<QueuedPrompt, 'text' | 'images' | 'doc' | 'pageNotes'>

export function returnToComposer(get: StoreGet, sid: string, prompt: ReturnedPrompt, focus = true): void {
  get().restoreDoc(sid, prompt.doc ?? textDoc(prompt.text, prompt.images), focus)
  get().restorePageNotes(prompt.pageNotes)
}

export function userPrompt(it: UserItem): ReturnedPrompt {
  const images = it.images?.map(dataUrlToPromptImage).filter((im): im is PromptImage => im !== null)
  return { text: it.text, images: images?.length ? images : undefined, doc: it.doc }
}

export function lastUserPrompt(items: ThreadItem[]): ReturnedPrompt | undefined {
  const last = items.findLast((it): it is UserItem => it.role === 'user')
  return last && userPrompt(last)
}
