// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import {
  asProjectId,
  type RunNowResult,
  type ScheduleAnswer,
  type ScheduleDraft,
  type ScheduleView
} from '@shared/protocol'
import { presetCron } from '@shared/schedule-time'
import { appendItem, filterThread, mapThread, nextId } from '../helpers'
import { taskOfRun } from '../schedule-selectors'
import type { ThreadItem } from '../thread-types'
import type { State } from '../types'
import type { EventHandlers, Slice, StoreSet } from './kit'
import { trace } from '../../components/lib/trace'

const api = window.api
const log = trace('store')
const evlog = trace('event')

export interface ScheduleFormState {
  draft: ScheduleDraft
  editId?: string
}

export interface SchedulesSlice {
  schedules: ScheduleView[]
  scheduleTaskId: string | null
  scheduleForm: ScheduleFormState | null
  gateDeadlines: Record<string, number>
  schedulePopFor: string | null
  scheduleRunPopFor: string | null
  loadSchedules(): Promise<void>
  openSchedules(taskId?: string | null): void
  openSchedulePopover(sessionId: string): void
  openScheduleRun(taskId: string): void
  openScheduleForm(draft?: Partial<ScheduleDraft>, editId?: string): void
  closeScheduleForm(): void
  saveSchedule(draft: ScheduleDraft): Promise<ScheduleView>
  deleteSchedule(id: string): Promise<void>
  setScheduleEnabled(id: string, enabled: boolean): Promise<void>
  runScheduleNow(id: string): Promise<RunNowResult>
  answerScheduleProposal(sessionId: string, requestId: string, answer: ScheduleAnswer): Promise<void>
}

type ScheduleGate = Extract<ThreadItem, { role: 'scheduleGate' }>

const readable = (err: unknown): string =>
  String(err instanceof Error ? err.message : err).replace(/^Error invoking remote method '[^']*': (Error: )?/, '')

function defaultDraft(s: State): ScheduleDraft {
  const active = s.activeId ? s.sessions.find((x) => x.id === s.activeId) : undefined
  return {
    projectId: active?.projectId ?? s.selectedProjectId ?? s.projects[0]?.id ?? asProjectId(''),
    name: '',
    prompt: '',
    when: { kind: 'cron', expr: presetCron({ kind: 'weekdays', hour: 9, minute: 0 }) },
    target: { kind: 'new-session', worktree: false }
  }
}

function withSchedule(list: readonly ScheduleView[], view: ScheduleView): ScheduleView[] {
  return list.some((t) => t.id === view.id) ? list.map((t) => (t.id === view.id ? view : t)) : [...list, view]
}

function cardRequestId(it: ThreadItem): string | undefined {
  if (it.role === 'permission') return it.request.id
  if (it.role === 'elicitation') return it.elicitation.requestId
  return 'requestId' in it ? it.requestId : undefined
}

export function dropSessionDeadlines(s: State, sessionId: string): Partial<State> | State {
  const ids = new Set((s.threads[sessionId] ?? []).map(cardRequestId).filter((id) => id !== undefined))
  const kept = Object.entries(s.gateDeadlines).filter(([id]) => !ids.has(id))
  return kept.length === Object.keys(s.gateDeadlines).length ? s : { gateDeadlines: Object.fromEntries(kept) }
}

function withoutDeadline(deadlines: Record<string, number>, requestId: string): Record<string, number> {
  const { [requestId]: _gone, ...rest } = deadlines
  return rest
}

const isGate = (requestId: string) => (it: ThreadItem): it is ScheduleGate =>
  it.role === 'scheduleGate' && it.requestId === requestId

export function dropScheduleGate(set: StoreSet, sessionId: string, requestId: string): void {
  const gate = isGate(requestId)
  set((s) => {
    const hasGate = s.threads[sessionId]?.some(gate) ?? false
    if (!hasGate && s.gateDeadlines[requestId] === undefined) return s
    return {
      gateDeadlines: withoutDeadline(s.gateDeadlines, requestId),
      ...(hasGate ? { threads: filterThread(s.threads, sessionId, (it) => !gate(it)) } : {})
    }
  })
}

function markGate(set: StoreSet, sessionId: string, requestId: string, status: ScheduleGate['status']): void {
  const gate = isGate(requestId)
  set((s) =>
    s.threads[sessionId]?.some(gate)
      ? { threads: mapThread(s.threads, sessionId, (it) => (gate(it) ? { ...it, status } : it)) }
      : s
  )
}

function openScheduleRun(set: StoreSet, s: State, taskId: string): void {
  const active = s.sessions.find((x) => x.id === s.activeId)
  if (s.view === 'session' && taskOfRun(s.schedules, active)?.id === taskId) set({ scheduleRunPopFor: taskId })
  else s.openSchedules(taskId)
}

export const createSchedulesSlice: Slice<SchedulesSlice> = (set, get) => ({
  schedules: [],
  scheduleTaskId: null,
  scheduleForm: null,
  gateDeadlines: {},
  schedulePopFor: null,
  scheduleRunPopFor: null,

  loadSchedules: async () => {
    try {
      set({ schedules: await api.listSchedules() })
    } catch (err) {
      log.warn('loadSchedules.err', { err: String(err) })
    }
  },

  openSchedules: (taskId) => {
    set({
      view: 'schedules',
      scheduleTaskId: taskId ?? null,
      activeId: null,
      agentStack: [],
      magnify: null,
      focusedPeerId: null,
      changesScope: null
    })
  },

  openSchedulePopover: (sessionId) => {
    set({ schedulePopFor: sessionId })
    void get().openSession(sessionId)
  },

  openScheduleRun: (taskId) => openScheduleRun(set, get(), taskId),

  openScheduleForm: (partial, editId) => {
    const id = editId ?? partial?.id
    const draft: ScheduleDraft = { ...defaultDraft(get()), ...partial, ...(id ? { id } : {}) }
    set({ scheduleForm: id ? { draft, editId: id } : { draft } })
  },

  closeScheduleForm: () => set({ scheduleForm: null }),

  saveSchedule: async (draft) => {
    log('saveSchedule', { id: draft.id, target: draft.target.kind })
    try {
      const view = await api.saveSchedule(draft)
      set((s) => ({ schedules: withSchedule(s.schedules, view), scheduleForm: null }))
      return view
    } catch (err) {
      throw new Error(readable(err))
    }
  },

  deleteSchedule: async (id) => {
    log('deleteSchedule', { id })
    try {
      await api.deleteSchedule(id)
      set((s) => ({
        schedules: s.schedules.filter((t) => t.id !== id),
        ...(s.scheduleTaskId === id ? { scheduleTaskId: null } : {})
      }))
    } catch (err) {
      log.warn('deleteSchedule.err', { id, err: String(err) })
    }
  },

  setScheduleEnabled: async (id, enabled) => {
    set((s) => ({ schedules: s.schedules.map((t) => (t.id === id ? { ...t, enabled } : t)) }))
    try {
      await api.setScheduleEnabled(id, enabled)
    } catch (err) {
      log.warn('setScheduleEnabled.err', { id, enabled, err: String(err) })
      await get().loadSchedules()
    }
  },

  runScheduleNow: async (id) => {
    log('runScheduleNow', { id })
    try {
      return await api.runScheduleNow(id)
    } catch (err) {
      return { started: false, why: { kind: 'error', message: readable(err) } }
    }
  },

  answerScheduleProposal: async (sessionId, requestId, answer) => {
    log('answerScheduleProposal', { sid: sessionId, requestId, answer: answer.answer })
    const gate = get().threads[sessionId]?.find(isGate(requestId))
    markGate(set, sessionId, requestId, 'answered')
    if (answer.answer === 'edit' && gate) get().openScheduleForm(gate.proposal.draft)
    try {
      await api.answerScheduleProposal(requestId, answer)
    } catch (err) {
      log.warn('answerScheduleProposal.err', { sid: sessionId, requestId, err: String(err) })
      markGate(set, sessionId, requestId, 'pending')
    }
  }
})

export const scheduleEvents: EventHandlers<'schedules.changed' | 'schedule.proposed' | 'schedule.decided' | 'gate.deadline'> = {
  'schedules.changed': (set, _get, e) => {
    evlog('schedules.changed', { count: e.schedules.length })
    set((s) => ({
      schedules: e.schedules,
      ...(s.scheduleTaskId && !e.schedules.some((t) => t.id === s.scheduleTaskId) ? { scheduleTaskId: null } : {})
    }))
  },

  'schedule.proposed': (set, _get, e) => {
    evlog('schedule.proposed', { sid: e.sessionId, requestId: e.requestId, action: e.proposal.action })
    appendItem(set, e.sessionId, {
      id: nextId(),
      role: 'scheduleGate',
      requestId: e.requestId,
      proposal: e.proposal,
      status: 'pending'
    })
  },

  'schedule.decided': (set, _get, e) => {
    evlog('schedule.decided', { sid: e.sessionId, requestId: e.requestId })
    dropScheduleGate(set, e.sessionId, e.requestId)
  },

  'gate.deadline': (set, _get, e) => {
    evlog('gate.deadline', { sid: e.sessionId, requestId: e.requestId, at: e.at })
    set((s) => ({ gateDeadlines: { ...s.gateDeadlines, [e.requestId]: e.at } }))
  }
}
