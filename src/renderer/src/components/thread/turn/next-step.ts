// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { NextStep } from '@shared/protocol'
import { isWrapUp } from '@shared/tool-kind'
import { nextStepReplyLabel } from '@shared/next-step'
import type { ThreadItem } from '../../../store'
import type { Block } from '../blocks'

const isWrapUpItem = (it: ThreadItem): it is Extract<ThreadItem, { role: 'action' }> =>
  it.role === 'action' && isWrapUp(it.card.tool)

export type NextForm = { id: string; step: NextStep } | undefined
export type NextReply = { step: NextStep; label: string }

export function withoutWrapUp(items: ThreadItem[]): { items: ThreadItem[]; next?: NextForm } {
  if (!items.some(isWrapUpItem)) return { items }
  let next: NextForm
  for (const it of items) if (isWrapUpItem(it) && it.card.nextStep?.ask) next = { id: it.id, step: it.card.nextStep }
  return { items: items.filter((it) => !isWrapUpItem(it)), next }
}

export function nextReply(prev: Block | undefined, cur: Block): NextReply | undefined {
  if (cur.kind !== 'user' || prev?.kind !== 'assist') return undefined
  const step = withoutWrapUp(prev.items).next?.step
  const label = step && nextStepReplyLabel(step, cur.item.text)
  return label ? { step: step!, label } : undefined
}
