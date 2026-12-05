// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { codexModelId } from '@shared/codex'
import type { HistoryItem } from '@shared/protocol'
import { stoppedSteps } from '../transcript'
import type { TurnWorkRecord } from './m3-seams'
import type { Turn } from './server/protocol/v2/Turn'

export type WorkStamp = NonNullable<Extract<HistoryItem, { kind: 'user' }>['work']>

const MS_PER_S = 1000

export function workStamp(
  records: Readonly<Record<string, TurnWorkRecord>> | undefined,
  group: readonly Turn[]
): WorkStamp | undefined {
  const found = group.flatMap((turn) => records?.[turn.id] ?? []).filter((r) => r.status === undefined)
  const last = found[found.length - 1]
  const durationMs = groupDurationMs(group)
  if (last === undefined || durationMs === undefined) return undefined
  const rerouted = [...found].reverse().find((r) => r.reroutedFrom !== undefined)
  return {
    durationMs,
    tokens: found.reduce((sum, r) => sum + r.tokens, 0),
    ...(last.model !== undefined && { model: codexModelId(last.model) }),
    ...(rerouted?.reroutedFrom !== undefined && {
      rerouted: { from: codexModelId(rerouted.reroutedFrom), reason: rerouted.reroutedReason ?? 'other' }
    })
  }
}

function groupDurationMs(group: readonly Turn[]): number | undefined {
  let total = 0
  for (const turn of group) {
    const ms = turnDurationMs(turn)
    if (ms === undefined) return undefined
    total += ms
  }
  return total
}

function turnDurationMs({ durationMs, startedAt, completedAt }: Turn): number | undefined {
  if (durationMs !== null) return durationMs
  return startedAt !== null && completedAt !== null ? (completedAt - startedAt) * MS_PER_S : undefined
}

export function withTurnPlan(
  items: HistoryItem[],
  group: readonly Turn[],
  records: Readonly<Record<string, TurnWorkRecord>> | undefined
): HistoryItem[] {
  const turn = group.findLast((t) => records?.[t.id]?.plan?.length)
  const rec = turn && records?.[turn.id]
  if (!turn || !rec?.plan) return items
  const steps = rec.status ? stoppedSteps(rec.plan) : rec.plan
  const anchor = rec.planAfter === undefined ? -1 : items.findIndex((it) => it.id === rec.planAfter)
  const at = anchor >= 0 ? anchor + 1 : items.findIndex((it) => it.kind === 'user') + 1
  return [...items.slice(0, at), { kind: 'plan', id: `${turn.id}:plan`, steps }, ...items.slice(at)]
}
