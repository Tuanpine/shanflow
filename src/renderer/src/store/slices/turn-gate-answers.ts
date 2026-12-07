// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { PermissionDecision, PlanDecision } from '@shared/protocol'
import type { ThreadItem } from '../thread-types'
import type { StoreGet, StoreSet } from './kit'
import { answerCard } from '../answer-card'
import { filterThread, mapThread } from '../thread-ops'
import { maskSecretAnswers } from '@shared/question-mask'
import { trace } from '../../components/lib/trace'

const api = window.api
const log = trace('store')

type PermItem = Extract<ThreadItem, { role: 'permission' }>
type QuestionItem = Extract<ThreadItem, { role: 'question' }>

export interface GateAnswers {
  answer(requestId: string, decision: PermissionDecision): Promise<void>
  answerPlanDecision(sessionId: string, requestId: string, decision: PlanDecision): Promise<void>
  answerQuestion(sessionId: string, requestId: string, answers: string[][] | null): Promise<void>
}

const pendingPermission =
  (requestId: string) =>
  (it: ThreadItem): it is PermItem =>
    it.role === 'permission' && it.request.id === requestId && it.status === 'pending'

const pendingQuestion =
  (requestId: string) =>
  (it: ThreadItem): it is QuestionItem =>
    it.role === 'question' && it.requestId === requestId && it.status === 'pending'

export const gateAnswers = (set: StoreSet, get: StoreGet): GateAnswers => ({
  answer: async (requestId, decision) => {
    log('answerPermission', { requestId, decision })
    const status = decision === 'deny' || decision === 'turn-off' ? 'denied' : 'allowed'
    await answerCard(
      set,
      pendingPermission(requestId),
      (it) => ({ ...it, status, decision }),
      () => api.answerPermission(requestId, decision)
    )
  },

  answerPlanDecision: async (sessionId, requestId, decision) => {
    log('answerPlanDecision', { sid: sessionId, requestId, kind: decision.kind })
    const status = decision.kind === 'keep-planning' ? 'denied' : 'allowed'
    const sent = await answerCard(
      set,
      pendingPermission(requestId),
      (it) => ({ ...it, status }),
      () => api.answerPlanDecision(requestId, decision)
    )
    const plan = (it: ThreadItem): boolean => it.role === 'permission' && it.request.id === requestId
    if (sent) set((s) => ({ threads: filterThread(s.threads, sessionId, (it) => !plan(it)) }))
  },

  answerQuestion: async (sessionId, requestId, answers) => {
    log('answerQuestion', { sid: sessionId, requestId, count: answers?.length ?? 0 })
    const send = (): Promise<void> => api.answerQuestion(requestId, answers, sessionId)
    if (get().threads[sessionId]?.some((it) => pendingQuestion(requestId)(it) && it.async)) {
      const closed = (it: ThreadItem): ThreadItem => (pendingQuestion(requestId)(it) ? { ...it, status: 'answered' } : it)
      if (!answers) set((s) => ({ threads: mapThread(s.threads, sessionId, closed) }))
      return send().catch((err: unknown) => log.warn('answerQuestion.failed', { err: String(err) }))
    }
    await answerCard(
      set,
      pendingQuestion(requestId),
      (it) => ({ ...it, status: 'answered', answers: maskSecretAnswers(it.questions, answers), at: Date.now() }),
      send
    )
  }
})
