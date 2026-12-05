// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentEngine, NearLimitSessionRow, NearLimitWarning, QueueItemView, Session, SessionStatus } from '@shared/protocol'
import { nearLimitLine } from '@shared/near-limit'
import { sessionEngine } from '@shared/codex'
import type { SessionTask } from '../../store/types'
import { relTime } from '../../store/format'
import { liveBackgroundTasks } from './presence'

const RECENT_READING_MS = 2 * 60_000

export function nearLimitStale(w: NearLimitWarning, now: number): boolean {
  return w.readAt === undefined || now - w.readAt > RECENT_READING_MS
}

export function nearLimitAgeTip(w: NearLimitWarning, now: number): string {
  return w.readAt === undefined ? 'Reading age unknown' : `Read ${relTime(w.readAt, now)} ago`
}

export function nearLimitLive(w: NearLimitWarning, now: number): boolean {
  return !w.resetsAt || Date.parse(w.resetsAt) > now
}

const plural = (n: number, noun: string): string => `${n} ${noun}${n === 1 ? '' : 's'}`

export function nearLimitArrival(ws: readonly NearLimitWarning[], running: number, now: number, engine?: string): string {
  const lines = ws.map((w) => nearLimitLine(w, now, engine))
  return `Plan limit: ${lines.join(' ')}${running ? ` ${plural(running, 'session')} running.` : ''}`
}

export function spendsNearLimit(sessions: readonly Session[], sessionId: string, engine?: AgentEngine): boolean {
  const session = sessions.find((x) => x.id === sessionId)
  return session === undefined || engine === undefined || sessionEngine(session) === engine
}

export interface NearLimitLiveState {
  statuses: Record<string, SessionStatus>
  tasks: Record<string, Record<string, SessionTask>>
  queueView: Record<string, { items: QueueItemView[]; paused: boolean }>
}

export interface NearLimitRow {
  sessionId: string
  turn: boolean
  waiting: boolean
  tasks: number
  live: boolean
  queued: number
  held: number
  cold: boolean
  tokens?: number
}

export interface NearLimitListing extends NearLimitRow {
  actions: NearLimitSessionRow['actions']
  listWhenIdle: boolean
}

export function nearLimitListed(row: NearLimitListing, stoppedHere: boolean): boolean {
  return row.listWhenIdle || row.live || row.queued > 0 || row.held > 0 || stoppedHere
}

const LIVE_TURN: ReadonlySet<SessionStatus> = new Set(['running', 'awaiting-input', 'awaiting-permission'])
const WAITING: ReadonlySet<SessionStatus> = new Set(['awaiting-input', 'awaiting-permission'])

export function nearLimitRow(r: NearLimitSessionRow, s: NearLimitLiveState): NearLimitRow {
  const status = s.statuses[r.sessionId]
  const turn = status === undefined ? r.state === 'running' : LIVE_TURN.has(status)
  const tasks = liveBackgroundTasks(s.tasks[r.sessionId])
  const queue = s.queueView[r.sessionId]
  return {
    sessionId: r.sessionId,
    turn,
    waiting: status !== undefined && WAITING.has(status),
    tasks,
    live: turn || tasks > 0,
    queued: queue && !queue.paused ? queue.items.length : 0,
    held: queue?.paused ? queue.items.length : 0,
    cold: r.state === 'cold',
    ...(r.tokens !== undefined ? { tokens: r.tokens } : {})
  }
}

export function nearLimitRunningCount(s: NearLimitLiveState & { sessions: readonly Session[] }, engine?: AgentEngine): number {
  const ids = Object.keys(s.statuses).filter((id) => LIVE_TURN.has(s.statuses[id]!))
  const busy = Object.keys(s.tasks).filter((id) => liveBackgroundTasks(s.tasks[id]) > 0)
  return new Set([...ids, ...busy].filter((id) => spendsNearLimit(s.sessions, id, engine))).size
}

const rank = (r: NearLimitRow): number => (r.live ? 0 : r.cold ? 2 : 1)

export function nearLimitOrder(prev: readonly string[], rows: readonly NearLimitRow[]): string[] {
  const ids = new Set(rows.map((r) => r.sessionId))
  const joined = rows
    .filter((r) => !prev.includes(r.sessionId))
    .sort((a, b) => rank(a) - rank(b) || (b.tokens ?? 0) - (a.tokens ?? 0))
  return [...prev.filter((id) => ids.has(id)), ...joined.map((r) => r.sessionId)]
}

export function nearLimitSessionState(r: NearLimitListing, idleSince: number, now: number): string {
  if (r.waiting) return 'Waiting on you'
  if (r.turn) return `Running${r.tasks ? ` · ${plural(r.tasks, 'task')}` : r.queued ? ` · ${r.queued} queued` : ''}`
  if (r.tasks) return plural(r.tasks, 'background task')
  const idle = relTime(idleSince, now)
  const warmth = r.listWhenIdle ? ` · ${r.cold ? 'cold' : 'warm'}` : ''
  return `Idle${idle === 'now' ? '' : ` ${idle}`}${warmth}`
}

export function nearLimitStopTip(r: NearLimitRow): string {
  const ends = [r.turn && 'turn', r.tasks && plural(r.tasks, 'task')].filter(Boolean).join(', ')
  return `Ends ${ends}${r.queued ? `, holds ${r.queued} queued` : ''}`
}

export function nearLimitStopped(held: number): { words: string; tip: string } {
  if (!held) return { words: 'stopped', tip: '' }
  return { words: `stopped · ${held} queued`, tip: `${plural(held, 'prompt')} held` }
}
