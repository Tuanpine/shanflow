// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ThreadItem } from '../../store'
import { subAgentParentId } from './units'

export type Block =
  { kind: 'user'; item: Extract<ThreadItem, { role: 'user' }> } | { kind: 'assist'; items: ThreadItem[] }

export function blockKey(b: Block): string {
  return b.kind === 'assist' ? b.items[0]!.id : b.item.id
}

export function group(items: ThreadItem[]): Block[] {
  const blocks: Block[] = []
  for (const item of items) {
    if (item.role === 'user') blocks.push({ kind: 'user', item })
    else if (item.role === 'wake' || item.role === 'rewound') blocks.push({ kind: 'assist', items: [item] })
    else appendAssist(blocks, item)
  }
  return blocks.flatMap(withoutDetachedChildren).map(withoutAskedQuestionCards)
}

export const isRewound = (
  b: Block
): b is { kind: 'assist'; items: [Extract<ThreadItem, { role: 'rewound' }>, ...ThreadItem[]] } =>
  b.kind === 'assist' && b.items[0]!.role === 'rewound'

function appendAssist(blocks: Block[], item: ThreadItem): void {
  const last = blocks[blocks.length - 1]
  if (last && last.kind === 'assist') last.items.push(item)
  else blocks.push({ kind: 'assist', items: [item] })
}

function withoutAskedQuestionCards(b: Block): Block {
  if (b.kind !== 'assist') return b
  const asked = new Set<string>()
  for (const it of b.items) if (it.role === 'question') asked.add(it.toolUseId)
  if (asked.size === 0) return b
  const kept = b.items.filter((it) => !(it.role === 'action' && asked.has(it.card.id)))
  return kept.length === b.items.length ? b : { kind: 'assist', items: kept }
}

function withoutDetachedChildren(b: Block): Block[] {
  if (b.kind !== 'assist') return [b]
  const taskIds = new Set<string>()
  for (const it of b.items) {
    if (it.role === 'action' && it.card.kind === 'task') taskIds.add(it.card.id)
  }
  const kept = b.items.filter((it) => {
    const pid = subAgentParentId(it)
    return pid === undefined || taskIds.has(pid)
  })
  if (kept.length === 0) return []
  return [kept.length === b.items.length ? b : { kind: 'assist', items: kept }]
}

function isHidden(it: ThreadItem, hidden: Set<string> | undefined): boolean {
  return !!hidden && it.role === 'action' && hidden.has(it.id)
}

export function windowStart(
  items: ThreadItem[],
  limit: number,
  hidden?: Set<string>
): { startItem: number; totalBlocks: number } {
  let totalBlocks = 0
  let blocksFromEnd = 0
  let startItem = items.length
  let inAssistRun = false
  for (let i = items.length - 1; i >= 0; i--) {
    const it = items[i]!
    if (isHidden(it, hidden)) continue
    if (it.role === 'user' || !inAssistRun) {
      totalBlocks++
      blocksFromEnd++
    }
    inAssistRun = it.role !== 'user' && it.role !== 'wake' && it.role !== 'rewound'
    if (blocksFromEnd <= limit) startItem = i
  }
  return { startItem, totalBlocks }
}

export function windowBlocks(
  items: ThreadItem[],
  limit: number,
  hidden?: Set<string>
): { blocks: Block[]; start: number } {
  const has = hidden && hidden.size ? hidden : undefined
  const { startItem, totalBlocks } = windowStart(items, limit, has)
  const tail = items.slice(startItem)
  const visible = has ? tail.filter((it) => !isHidden(it, has)) : tail
  const blocks = group(visible)
  return { blocks, start: totalBlocks - blocks.length }
}

export function assistantText(items: ThreadItem[]): string {
  const out: string[] = []
  for (const it of items) if (it.role === 'assistant' && it.text.trim()) out.push(it.text.trim())
  return out.join('\n\n')
}

export function settleStaleThinking(items: ThreadItem[]): ThreadItem[] {
  let lastTop = -1
  for (let i = items.length - 1; i >= 0; i--) {
    if (!subAgentParentId(items[i]!)) {
      lastTop = i
      break
    }
  }
  const stale = (it: ThreadItem, i: number): boolean =>
    it.role === 'thinking' && !subAgentParentId(it) && it.streaming === true && i < lastTop
  if (!items.some(stale)) return items
  return items.map((it, i) => (stale(it, i) ? { ...it, streaming: undefined } : it))
}

export function withoutHiddenThinking(items: ThreadItem[], claims: Record<string, boolean>): ThreadItem[] {
  return items.filter((it) => it.role !== 'thinking' || it.streaming || claims[it.id] === true)
}

export interface TurnMeta {
  at?: number | undefined
  forkBefore?: string | null | undefined
  lineFork?: string | undefined
  lineForkBefore?: string | null | undefined
}

export function turnMeta(blocks: Block[]): TurnMeta[] {
  const forks = forkPoints(blocks)
  let at: number | undefined
  return blocks.map((b, i) => {
    if (b.kind === 'user') at = b.item.at
    else if (b.items[0]!.role === 'wake') at = b.items[0]!.at
    const lines = b.kind === 'assist' ? linesAfterTurn(b.items) : []
    if (!lines.length) return { at, forkBefore: forks[i] }
    const before = lines[0]!.compact?.checkpointUuid ? lines[0]!.id : forks[i]
    if (forks[i] === undefined) return { at, forkBefore: before }
    return { at, forkBefore: before, lineFork: lines.at(-1)!.id, lineForkBefore: forks[i] }
  })
}

type CompactionItem = Extract<ThreadItem, { role: 'assistant' }>

const isLine = (it: ThreadItem): it is CompactionItem => it.role === 'assistant' && it.compact !== undefined

function linesAfterTurn(items: ThreadItem[]): CompactionItem[] {
  const lines: CompactionItem[] = []
  for (let i = items.length - 1; i >= 0; i--) {
    const it = items[i]!
    if (isLine(it)) lines.unshift(it)
    else if (it.role !== 'nestRecord' && it.role !== 'carried') break
  }
  return lines
}

function forkPoints(blocks: Block[]): Array<string | null | undefined> {
  const out: Array<string | null | undefined> = []
  let next: string | null | undefined = null
  for (let i = blocks.length - 1; i >= 0; i--) {
    out[i] = next
    const b = blocks[i]!
    if (b.kind === 'user') next = b.item.checkpointUuid ? b.item.id : undefined
  }
  return out
}
