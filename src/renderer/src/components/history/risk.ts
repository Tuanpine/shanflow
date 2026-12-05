// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AtRiskEntry, Session } from '@shared/protocol'

export interface RiskRow {
  sessionId: string
  state: 'warm' | 'cold'
  tokens: number
  warmLeftMs?: number
  idleSince?: number
}

export function rosterRows(
  roster: AtRiskEntry[],
  sessionsById: Record<string, Session>,
  now: number
): RiskRow[] {
  const rows: RiskRow[] = []
  for (const e of roster) {
    const session = sessionsById[e.sessionId]
    if (!session) continue
    rows.push(
      e.band === 'expiring'
        ? {
            sessionId: e.sessionId,
            state: 'warm',
            tokens: e.tokens,
            warmLeftMs: Math.max(0, (e.warmExpiresAt ?? now) - now)
          }
        : { sessionId: e.sessionId, state: 'cold', tokens: e.tokens, idleSince: session.lastActiveAt }
    )
  }
  rows.sort((a, b) => {
    if (a.state !== b.state) return a.state === 'warm' ? -1 : 1
    return a.state === 'warm'
      ? (a.warmLeftMs ?? 0) - (b.warmLeftMs ?? 0)
      : (b.idleSince ?? 0) - (a.idleSince ?? 0)
  })
  return rows
}

export function warmMinLeft(ms: number): number {
  return Math.max(1, Math.round(ms / 60_000))
}

export function idleSinceLabel(at: number): string {
  const d = new Date(at)
  const time = d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
  const today = new Date()
  const sameDay = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
  if (sameDay(d, today)) return time
  if (sameDay(d, new Date(today.getTime() - 86_400_000))) return `yesterday ${time}`
  return `${d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}, ${time}`
}
