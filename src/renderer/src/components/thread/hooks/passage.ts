// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AsideMessageRef } from '@shared/protocol'
import type { ThreadItem } from '../../../store'

export interface Passage {
  anchor: number
  ordinal: number
  query: string
}

export function passageTarget(items: ThreadItem[], { anchor, ordinal, query }: Passage): string | undefined {
  const q = query.toLowerCase()
  if (!q) return undefined
  const says = (it: ThreadItem | undefined): boolean =>
    ((it?.role === 'user' && !it.steer) || it?.role === 'assistant') && it.text.toLowerCase().includes(q)
  if (says(items[anchor])) return items[anchor]!.id
  const matched = items.filter(says)
  return (matched[ordinal] ?? matched[0])?.id
}

export function promptBefore(items: ThreadItem[], id: string | undefined): string | undefined {
  const at = items.findIndex((it) => it.id === id)
  return items.slice(0, Math.max(at, 0)).findLast((it) => it.role === 'user' && !it.steer)?.id
}

export function messageTarget(items: ThreadItem[], { id, opening }: AsideMessageRef): string | undefined {
  if (id && items.some((it) => it.id === id)) return id
  const head = opening.slice(0, 80)
  return items.find((it) => (it.role === 'user' || it.role === 'assistant') && it.text.trim().startsWith(head))?.id
}
