// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { State } from './types'

export function without<T>(rec: Record<string, T>, sid: string): Record<string, T> {
  if (!(sid in rec)) return rec
  const { [sid]: _gone, ...rest } = rec
  return rest
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && Object.getPrototypeOf(v) === Object.prototype

function dropWhere<T>(rec: Record<string, T>, gone: (k: string) => boolean): Record<string, T> {
  let out: Record<string, T> | undefined
  for (const k of Object.keys(rec)) {
    if (!gone(k)) continue
    out ??= { ...rec }
    delete out[k]
  }
  return out ?? rec
}

export function sweepSessionRecords(s: State, id: string): Partial<State> {
  const swept: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(s)) if (isRecord(value) && id in value) swept[key] = without(value, id)
  const items = s.threads[id] ?? []
  const itemIds = new Set(items.map((it) => it.id))
  const uuids = new Set(items.flatMap((it) => (it as { checkpointUuid?: string }).checkpointUuid ?? []))
  return {
    ...(swept as Partial<State>),
    externalRunning: s.externalRunning.has(id)
      ? new Set([...s.externalRunning].filter((x) => x !== id))
      : s.externalRunning,
    turnWork: dropWhere(s.turnWork, (k) => itemIds.has(k)),
    glossBuffer: dropWhere(s.glossBuffer, (k) => uuids.has(k)),
    chatHistory: dropWhere(s.chatHistory, (k) => k.split('::').includes(id))
  }
}
