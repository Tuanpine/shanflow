// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { HistoryItem, SubAgentMeta } from '@shared/protocol'
import type { TranscriptFrame } from './transcript-frame'
import { parseHistory } from './parse-history'

export function parseSubAgentRuns(raw: string): Record<string, HistoryItem[]> {
  const groups = new Map<string, string[]>()
  const seen = new Set<string>()
  for (const line of raw.split('\n')) {
    if (!line.trim()) continue
    let obj: TranscriptFrame
    try {
      obj = JSON.parse(line)
    } catch {
      continue
    }
    const pid = obj?.parent_tool_use_id
    if (typeof pid !== 'string' || !pid) continue
    if (typeof obj.uuid === 'string') {
      if (seen.has(obj.uuid)) continue
      seen.add(obj.uuid)
    }
    const arr = groups.get(pid) ?? []
    arr.push(line)
    groups.set(pid, arr)
  }

  const out: Record<string, HistoryItem[]> = {}
  for (const [pid, lines] of groups) {
    const items = parseHistory(lines.join('\n'))
    if (items.length) out[pid] = items
  }
  return out
}

export function parseSubAgentMeta(raw: string): Record<string, SubAgentMeta> {
  interface Acc {
    model?: string
    tokens: number
    first?: number
    last?: number
  }
  const acc = new Map<string, Acc>()
  const seen = new Set<string>()
  for (const line of raw.split('\n')) {
    if (!line.trim()) continue
    let obj: TranscriptFrame
    try {
      obj = JSON.parse(line)
    } catch {
      continue
    }
    const pid = obj?.parent_tool_use_id
    if (typeof pid !== 'string' || !pid) continue
    if (typeof obj.uuid === 'string') {
      if (seen.has(obj.uuid)) continue
      seen.add(obj.uuid)
    }
    const a = acc.get(pid) ?? { tokens: 0 }
    if (obj.type === 'assistant') {
      const m = obj.message
      if (typeof m?.model === 'string') a.model = m.model
      const out = m?.usage?.output_tokens
      if (typeof out === 'number') a.tokens += out
    }
    const t = obj._capturedAt
    if (typeof t === 'number') {
      a.first = a.first == null ? t : Math.min(a.first, t)
      a.last = a.last == null ? t : Math.max(a.last, t)
    }
    acc.set(pid, a)
  }

  const out: Record<string, SubAgentMeta> = {}
  for (const [pid, a] of acc) {
    const meta: SubAgentMeta = {}
    if (a.model) meta.model = a.model
    if (a.tokens) meta.tokens = a.tokens
    if (a.first != null && a.last != null && a.last > a.first) meta.durationMs = a.last - a.first
    out[pid] = meta
  }
  return out
}
