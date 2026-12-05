// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { SessionStatus } from '@shared/protocol'
import { relTime } from '../../store/format'
import { needLabel } from '../lib/presence'

export interface RecentRow {
  id: string
  title: string
  status: SessionStatus
  unseen: boolean
  offline: boolean
  since: number
  ask: string | undefined
}

export function recentRows(rows: readonly RecentRow[]): RecentRow[] {
  const live = (r: RecentRow): number => (r.status === 'running' ? 1 : 0)
  return [...rows].sort((a, b) => live(b) - live(a) || b.since - a.since)
}

export function recentTip(r: RecentRow): string {
  if (r.status === 'running') return 'Running'
  if (r.status === 'error') return 'Needs a fix'
  const need = needLabel(r.status, r.ask)
  if (need) return `Waiting on you — ${need}`
  return r.unseen && !r.offline ? 'Finished' : 'Idle'
}

export function recentAge(since: number, now: number): string {
  const secs = Math.max(0, Math.floor((now - since) / 1000))
  return secs < 60 ? `${secs}s` : relTime(since, now)
}

type Opener = (on: string | null) => void
let opener: Opener | null = null
export const openRecent = (on: string | null): void => opener?.(on)
export const setRecentOpener = (fn: Opener | null): void => {
  opener = fn
}
