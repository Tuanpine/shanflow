// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ActionCard } from '@shared/protocol'
import type { ThreadItem } from '../store/thread-types'

const STOP_TOOLS = new Set(['TaskStop', 'KillBash', 'KillShell'])

export function isRunCard(card: ActionCard): boolean {
  return card.kind === 'task' && !STOP_TOOLS.has(card.tool ?? '')
}

export function collectTaskCards(
  thread: ThreadItem[],
  runs: Record<string, ThreadItem[]>
): Map<string, ActionCard> {
  const map = new Map<string, ActionCard>()
  const scan = (items: ThreadItem[]) => {
    for (const it of items) {
      if (it.role === 'action' && isRunCard(it.card)) map.set(it.card.id, it.card)
    }
  }
  scan(thread)
  for (const items of Object.values(runs)) scan(items)
  return map
}

export function delegatedPrompt(run: ThreadItem[] | undefined): string | undefined {
  const first = run?.find((i) => i.role === 'user')
  return first && first.role === 'user' ? first.text : undefined
}

export function returnedBy(it: ThreadItem | undefined): string | undefined {
  if (it?.role === 'assistant') return it.text.trim() ? it.text : undefined
  if (it?.role === 'action' && it.card.tool === 'StructuredOutput') return it.card.detail
  return undefined
}

export function returnedResult(run: ThreadItem[] | undefined): string | undefined {
  if (!run) return undefined
  for (let i = run.length - 1; i >= 0; i--) {
    const result = returnedBy(run[i])
    if (result !== undefined) return result
  }
  return undefined
}

export function taskOutput(
  thread: ThreadItem[],
  runs: Record<string, ThreadItem[]>,
  taskId: string
): string | undefined {
  const scan = (items: ThreadItem[]): string | undefined => {
    for (const it of items) {
      if (it.role === 'action' && isRunCard(it.card) && it.card.id === taskId)
        return it.output.trim() || undefined
    }
    return undefined
  }
  return scan(thread) ?? Object.values(runs).map(scan).find(Boolean)
}

export function transcriptItems(run: ThreadItem[] | undefined): ThreadItem[] {
  if (!run?.length) return []
  const firstUser = run.findIndex((i) => i.role === 'user')
  if (firstUser === -1) return run
  return run.filter((_, i) => i !== firstUser)
}
