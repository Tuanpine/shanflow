// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { Session, StartAnswer } from '@shared/protocol'
import { appendItem, mapThread, nextId } from '../helpers'
import type { ThreadItem } from '../thread-types'
import type { EventHandlers, Slice } from './kit'
import { trace } from '../../components/lib/trace'
import { keptIds } from '../kept-ids'
import { turnRunning } from '../session-status'

const api = window.api
const log = trace('store')
const evlog = trace('event')

const FOLD_KEY = 'nestFolded'

export interface NestingSlice {
  nestFolded: Record<string, true>
  toggleNestFold(parentId: string): void
  answerStartSessions(sessionId: string, requestId: string, answers: StartAnswer[]): Promise<void>
  detachSession(childId: string): Promise<void>
}

function withoutParent(s: Session): Session {
  const { parentId: _parent, ...rest } = s
  return rest
}

export const createNestingSlice: Slice<NestingSlice> = (set, get, store) => ({
  nestFolded: keptIds(store, FOLD_KEY, (s) => s.nestFolded),

  toggleNestFold: (parentId) => {
    const { [parentId]: folded, ...rest } = get().nestFolded
    set({ nestFolded: folded ? rest : { ...rest, [parentId]: true } })
  },

  answerStartSessions: async (sessionId, requestId, answers) => {
    log('answerStartSessions', { sid: sessionId, requestId, answers: answers.length })
    try {
      await api.answerStartSessions(requestId, answers)
    } catch (err) {
      log.warn('answerStartSessions.err', { sid: sessionId, requestId, err: String(err) })
    }
  },

  detachSession: async (childId) => {
    log('detachSession', { sid: childId })
    set((s) => ({ sessions: s.sessions.map((x) => (x.id === childId ? withoutParent(x) : x)) }))
    try {
      await api.detachSession(childId)
    } catch (err) {
      log.warn('detachSession.err', { sid: childId, err: String(err) })
      void get().refreshSessions()
    }
  }
})

type StartGateItem = Extract<ThreadItem, { role: 'startGate' }>

const isReportWaits = (it: ThreadItem): boolean => it.role === 'nestRecord' && it.record.kind === 'report-waits'

function recordIndex(items: readonly ThreadItem[], at: number, running: boolean): number {
  const later = items.findIndex((it) => it.role === 'user' && it.at !== undefined && it.at > at)
  if (later >= 0) return later
  if (running) {
    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i]
      if (it?.role === 'user' && it.steer !== 'steering') return i
    }
  }
  return items.length
}

export const nestingEvents: EventHandlers<'start.proposed' | 'start.decided' | 'nest.record'> = {
  'start.proposed': (set, _get, e) => {
    evlog('start.proposed', { sid: e.sessionId, requestId: e.requestId, tasks: e.tasks.length })
    appendItem(set, e.sessionId, {
      id: nextId(),
      role: 'startGate',
      requestId: e.requestId,
      tasks: e.tasks,
      decided: {},
      decidedAt: {},
      status: 'pending'
    })
  },

  'start.decided': (set, get, e) => {
    evlog('start.decided', { sid: e.sessionId, requestId: e.requestId, index: e.record.index, verb: e.record.verb })
    if (get().threads[e.sessionId] === undefined) return
    const decide = (it: StartGateItem): StartGateItem => {
      const decided = { ...it.decided, [e.record.index]: e.record }
      const done = it.tasks.every((t) => decided[t.index] !== undefined)
      const status = it.status === 'pending' && done ? 'done' : it.status
      return { ...it, decided, decidedAt: { ...it.decidedAt, [e.record.index]: Date.now() }, status }
    }
    set((s) => ({
      threads: mapThread(s.threads, e.sessionId, (it) =>
        it.role === 'startGate' && it.requestId === e.requestId ? decide(it) : it
      )
    }))
  },

  'nest.record': (set, get, e) => {
    evlog('nest.record', { sid: e.sessionId, kind: e.record.kind })
    if (get().threads[e.sessionId] === undefined) return
    set((s) => {
      const items = (s.threads[e.sessionId] ?? []).filter((it) => !isReportWaits(it))
      const running = turnRunning(s, e.sessionId) && e.record.kind !== 'schedule'
      const at = recordIndex(items, e.record.at, running)
      const record: ThreadItem = { id: nextId(), role: 'nestRecord', record: e.record }
      return { threads: { ...s.threads, [e.sessionId]: [...items.slice(0, at), record, ...items.slice(at)] } }
    })
  }
}
