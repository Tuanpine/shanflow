// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentEngine, NearLimitSessionRow } from '@shared/protocol'
import { nearLimitOrder, nearLimitRow, nearLimitStopTip, type NearLimitListing, type NearLimitLiveState } from '../lib/near-limit'

export interface QuitRow extends NearLimitListing {
  engine: AgentEngine
  compactable: boolean
}

export function quitRow(r: NearLimitSessionRow, s: NearLimitLiveState): QuitRow {
  const row = nearLimitRow(r, s)
  const compactable = r.engine === 'claude' && r.large === true && !row.waiting
  return { ...row, live: row.live || r.state === 'running', actions: r.actions, listWhenIdle: r.listWhenIdle, engine: r.engine, compactable }
}

export function quitListed(rows: readonly QuitRow[]): string[] {
  return nearLimitOrder([], rows.filter((r) => r.live || r.compactable))
}

export function quitCompactTip(r: QuitRow): string | undefined {
  return r.live ? nearLimitStopTip(r) : undefined
}

export const quitSize = (tokens: number): string => `${Math.round(tokens / 1000)}k`
