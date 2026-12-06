// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { HistoryItem } from '@shared/protocol'
import { carryBudget, renderCarry, type CarryText } from '../../transcript'
import { FALLBACK_WINDOW } from './models'

const USER_INPUT = new Set<HistoryItem['kind']>(['user', 'carried', 'question'])

export function handoffItems(items: readonly HistoryItem[]): HistoryItem[] {
  const out: HistoryItem[] = []
  for (const item of items) {
    if (item.kind === 'assistant' && !item.compact && out.at(-1)?.kind === 'assistant') out.pop()
    if (USER_INPUT.has(item.kind) || (item.kind === 'assistant' && !item.compact)) out.push(item)
  }
  return out
}

export function renderHandoff(items: readonly HistoryItem[], contextWindow = FALLBACK_WINDOW): CarryText | undefined {
  return renderCarry(handoffItems(items), 'antigravity', carryBudget(contextWindow))
}
