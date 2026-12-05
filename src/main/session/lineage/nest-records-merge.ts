// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { HistoryItem, StoredNestRecord } from '@shared/protocol'

const atOf = (it: HistoryItem): number | undefined => (it.kind === 'user' || it.kind === 'assistant' ? it.at : undefined)

const recordItem = (record: StoredNestRecord): HistoryItem => ({ kind: 'nest-record', record })

export function mergeNestRecords(items: HistoryItem[], records: readonly StoredNestRecord[], truncated: boolean): HistoryItem[] {
  if (records.length === 0) return items
  const firstAt = truncated ? items.map(atOf).find((at) => at !== undefined) : undefined
  const pending = records.filter((r) => firstAt === undefined || r.at >= firstAt).sort((a, b) => a.at - b.at)
  const merged: HistoryItem[] = []
  for (const it of items) {
    const at = it.kind === 'user' ? it.at : undefined
    while (at !== undefined && pending[0] && pending[0].at < at) merged.push(recordItem(pending.shift() as StoredNestRecord))
    merged.push(it)
  }
  return [...merged, ...pending.map(recordItem)]
}
