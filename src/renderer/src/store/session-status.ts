// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { Session, SessionStatus } from '@shared/protocol'
import { without } from './session-sweep'
import type { State } from './types'

type StatusState = Pick<State, 'statuses' | 'presenceLit' | 'runMeta' | 'runPhase'>

export function turnRunning(s: Pick<State, 'runMeta'>, sid: string | null | undefined): boolean {
  return !!sid && !!s.runMeta[sid]
}

const AT_REST = new Set<SessionStatus | undefined>([undefined, 'idle', 'stopped', 'error'])

export function sessionStatus(s: StatusState, sid: string): SessionStatus | undefined {
  const status = s.statuses[sid]
  const ownRun = turnRunning(s, sid) || !!s.runPhase[sid]?.awaitingCompact
  return s.presenceLit[sid] || (ownRun && AT_REST.has(status)) ? 'running' : status
}

const WAITING = new Set<SessionStatus | undefined>(['awaiting-input', 'awaiting-permission'])

export function turnUnderWay(s: StatusState, sid: string): boolean {
  const status = sessionStatus(s, sid)
  return status === 'running' || (WAITING.has(status) && turnRunning(s, sid) && !s.runPhase[sid]?.turnDone)
}

let shown: { from: StatusState; out: Record<string, SessionStatus> } | undefined

const sameSources = (a: StatusState, b: StatusState): boolean =>
  a.statuses === b.statuses && a.runMeta === b.runMeta && a.runPhase === b.runPhase && a.presenceLit === b.presenceLit

function sameRecord(a: Record<string, SessionStatus>, b: Record<string, SessionStatus>): boolean {
  if (a === b) return true
  const keys = Object.keys(a)
  return keys.length === Object.keys(b).length && keys.every((k) => a[k] === b[k])
}

export function shownStatuses(s: StatusState): Record<string, SessionStatus> {
  if (shown && sameSources(shown.from, s)) return shown.out
  let out = s.statuses
  for (const sid of [...Object.keys(s.runMeta), ...Object.keys(s.runPhase), ...Object.keys(s.presenceLit)]) {
    const status = sessionStatus(s, sid)
    if (!status || out[sid] === status) continue
    if (out === s.statuses) out = { ...s.statuses }
    out[sid] = status
  }
  if (shown && sameRecord(shown.out, out)) out = shown.out
  const { statuses, runMeta, runPhase, presenceLit } = s
  shown = { from: { statuses, runMeta, runPhase, presenceLit }, out }
  return out
}

export function statusPatch(s: State, sid: string, status: SessionStatus): Partial<State> {
  return {
    statuses: { ...s.statuses, [sid]: status },
    localStatusAt: { ...s.localStatusAt, [sid]: Date.now() },
    ...(s.presenceLit[sid] ? { presenceLit: without(s.presenceLit, sid) } : {})
  }
}

export const seedStatuses = (sessions: readonly Session[]): Pick<State, 'statuses'> => ({
  statuses: Object.fromEntries(sessions.map((x) => [x.id, x.status]))
})
