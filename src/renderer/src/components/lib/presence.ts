// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { SessionStatus } from '@shared/protocol'
import { SEND_ASK, startAsk } from '@shared/nesting'
import type { SessionTask, ThreadItem } from '../../store/types'

export { liveVerb } from './actionVerb'

export function tasksActive(tasks: Record<string, SessionTask> | undefined): boolean {
  return !!tasks && Object.values(tasks).some((t) => t.status === 'running' || t.status === 'pending')
}

export function liveBackgroundTasks(tasks: Record<string, SessionTask> | undefined): number {
  if (!tasks) return 0
  return Object.values(tasks).filter(
    (t) => (t.status === 'running' || t.status === 'pending') && t.isBackgrounded
  ).length
}

export function stopBackgroundShown(
  tasks: Record<string, SessionTask> | undefined,
  localRunning: boolean
): boolean {
  return !localRunning && tasksActive(tasks)
}

export function effectiveStatus(
  status: SessionStatus,
  tasks: Record<string, SessionTask> | undefined
): SessionStatus {
  return status === 'idle' && tasksActive(tasks) ? 'running' : status
}

export function dotClass(status: SessionStatus): string {
  switch (status) {
    case 'running':
      return 'run'
    case 'awaiting-permission':
    case 'awaiting-input':
    case 'stopped':
      return 'wait'
    case 'error':
      return 'error'
    default:
      return 'idle'
  }
}

type StartGate = Extract<ThreadItem, { role: 'startGate' }>

const undecided = (gate: StartGate): number => gate.tasks.filter((t) => gate.decided[t.index] === undefined).length

const SCHEDULE_ASK = 'schedule a task'

function askOf(it: ThreadItem): string | undefined {
  switch (it.role) {
    case 'startGate':
      return it.status === 'pending' ? startAsk(undecided(it)) : undefined
    case 'confirm':
    case 'disambiguate':
      return it.status === 'pending' ? SEND_ASK : undefined
    case 'scheduleGate':
      return it.status === 'pending' ? SCHEDULE_ASK : undefined
    default:
      return undefined
  }
}

export function cardAsk(items: readonly ThreadItem[] | undefined): string | undefined {
  let ask: string | undefined
  for (const it of items ?? []) {
    if (it.role === 'permission' && it.status === 'pending') return undefined
    ask ??= askOf(it)
  }
  return ask
}

export function sessionAsk(status: SessionStatus | undefined, items: readonly ThreadItem[] | undefined): string | undefined {
  return status === 'awaiting-permission' ? cardAsk(items) : undefined
}

export function sessionAsks(
  statuses: Record<string, SessionStatus>,
  threads: Record<string, ThreadItem[]>
): Record<string, string> {
  const asks: Record<string, string> = {}
  for (const [id, status] of Object.entries(statuses)) {
    const ask = sessionAsk(status, threads[id])
    if (ask) asks[id] = ask
  }
  return asks
}

export type RosterGlyph = 'run' | 'perm' | 'ask' | 'halt' | 'error' | 'done' | 'idle'

export function rosterGlyph(status: SessionStatus, unseen: boolean, offline = false): RosterGlyph {
  switch (status) {
    case 'running':
      return 'run'
    case 'awaiting-permission':
      return 'perm'
    case 'awaiting-input':
      return 'ask'
    case 'stopped':
      return 'halt'
    case 'error':
      return 'error'
    default:
      return unseen && !offline ? 'done' : 'idle'
  }
}

export function statusVerb(status: SessionStatus, unseen: boolean, offline = false, ask?: string): string | null {
  switch (status) {
    case 'awaiting-permission':
      return `Needs you — ${ask ?? 'permission'}`
    case 'awaiting-input':
      return 'Needs you — question'
    case 'stopped':
      return 'Stopped'
    case 'error':
      return 'Error'
    default:
      if (offline) return 'Offline'
      return status === 'idle' && unseen ? 'Finished, unseen' : null
  }
}

export function needLabel(status: SessionStatus | undefined, ask?: string): string | null {
  switch (status) {
    case 'awaiting-permission':
      return ask ?? 'permission'
    case 'awaiting-input':
      return 'question'
    case 'stopped':
      return 'stopped'
    case 'error':
      return 'error'
    default:
      return null
  }
}
