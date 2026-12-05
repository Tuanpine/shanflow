// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { randomUUID } from 'crypto'
import type { AgentEvent, AgentQuestion } from '@shared/protocol'
import { maskSecretAnswers } from '@shared/question-mask'
import type { AnsweredQuestionEntry, QuestionAnchor } from '../../ports'
import type { StatusFacts } from '../status/status-authority'
import { logger } from '../../platform/logger'
import { PendingGate } from './pending-gate'
import { HeldCards, type HeldAnswer } from './held-cards'

const qlog = logger('question-broker')

export const QUESTION_HELD = 'held' as const
export const QUESTION_DISMISSED = 'dismissed' as const
export type QuestionReply = string[][] | null | typeof QUESTION_HELD | typeof QUESTION_DISMISSED

export class QuestionBroker {
  private gate: PendingGate<QuestionReply, AgentQuestion[]>
  private readonly held: HeldCards<AgentQuestion[]>

  constructor(
    private emit: (event: AgentEvent) => void,
    private status: Pick<StatusFacts, 'gateOpened' | 'gateSettled'>
  ) {
    this.gate = new PendingGate<QuestionReply, AgentQuestion[]>(emit, null)
    this.held = new HeldCards(emit, status)
  }

  ask(sessionId: string, questions: AgentQuestion[], toolUseId: string, signal?: AbortSignal): Promise<QuestionReply> {
    if (signal?.aborted) {
      qlog.info(`[${sessionId.slice(0, 8)}] question dismissed before it opened (${questions.length})`)
      return Promise.resolve(null)
    }
    const requestId = randomUUID()
    qlog.info(`[${sessionId.slice(0, 8)}] question asked (${questions.length})`)
    return new Promise((resolve) => {
      this.gate.register(requestId, { resolve, sessionId, meta: questions })
      this.emit({ type: 'question.asked', sessionId, requestId, toolUseId, questions })
      this.status.gateOpened(sessionId, requestId, 'question')
      if (!signal) return
      this.gate.dismissOnAbort(signal, requestId, null, (_p, reason) => {
        qlog.info(`[${sessionId.slice(0, 8)}] question dismissed (${reason})`)
        this.status.gateSettled(sessionId, requestId)
      })
    })
  }

  answer(requestId: string, answers: string[][] | null): string | undefined {
    const p = this.gate.take(requestId)
    if (!p) return undefined
    qlog.info(`[${p.sessionId.slice(0, 8)}] question ${answers ? 'answered' : 'dismissed'}`)
    this.status.gateSettled(p.sessionId, requestId)
    p.resolve(answers ?? QUESTION_DISMISSED)
    return p.sessionId
  }

  has(sessionId: string): boolean {
    return this.gate.has(sessionId)
  }

  cancel(sessionId: string): void {
    this.gate.cancel(sessionId, (_p, requestId) => {
      qlog.warn(`[${sessionId.slice(0, 8)}] question gate cancelled (fail-closed null)`)
      this.status.gateSettled(sessionId, requestId)
    })
  }

  public hold(sessionId: string): boolean {
    const held = this.held.hold(this.gate, sessionId, (questions) => ({ meta: questions, answer: QUESTION_HELD }))
    if (held) qlog.info(`[${sessionId.slice(0, 8)}] question held (${held}) — form stays open`)
    return held > 0
  }

  public answerHeld(requestId: string, answers: string[][] | null): HeldAnswer | undefined {
    const h = this.held.take(requestId)
    if (!h) return undefined
    qlog.info(`[${h.sessionId.slice(0, 8)}] held question ${answers ? 'answered — becomes the next prompt' : 'dismissed'}`)
    return answers ? { sessionId: h.sessionId, prompt: formatHeldAnswer(h.meta, answers) } : undefined
  }

  public hasHeld(sessionId: string): boolean {
    return this.held.has(sessionId)
  }

  public dropHeld(sessionId: string): void {
    this.held.drop(sessionId)
  }
}

export function answeredEntry(
  questions: AgentQuestion[],
  toolUseId: string,
  reply: QuestionReply,
  anchor?: QuestionAnchor
): AnsweredQuestionEntry | undefined {
  if (reply === null || reply === QUESTION_HELD) return undefined
  const answers = reply === QUESTION_DISMISSED ? null : maskSecretAnswers(questions, reply)
  return { toolUseId, questions, answers, at: Date.now(), ...anchor }
}

export function parseQuestions(input: Record<string, unknown>): AgentQuestion[] {
  const raw: unknown[] = Array.isArray(input.questions) ? input.questions : []
  return raw.map((q) => {
    const rq = q as { header?: unknown; question?: unknown; options?: unknown; multiSelect?: unknown }
    return {
      header: String(rq.header ?? ''),
      question: String(rq.question ?? ''),
      options: Array.isArray(rq.options)
        ? rq.options.map((o) => {
            const ro = o as { label?: unknown; description?: unknown }
            return {
              label: String(ro.label ?? ''),
              ...(typeof ro.description === 'string' ? { description: ro.description } : {})
            }
          })
        : [],
      multiSelect: !!rq.multiSelect
    }
  })
}

function answerLines(questions: AgentQuestion[], answers: string[][], label: (q: AgentQuestion) => string): string {
  return questions
    .map((q, i) => {
      const picked = answers[i] ?? []
      return `- ${label(q) || `Question ${i + 1}`}: ${picked.length ? picked.join(', ') : '(no selection)'}`
    })
    .join('\n')
}

export function formatAnswers(questions: AgentQuestion[], answers: string[][]): string {
  return `The user answered:\n${answerLines(questions, answers, (q) => q.header || q.question)}`
}

export function formatHeldAnswer(questions: AgentQuestion[], answers: string[][]): string {
  return `The user answered the question you asked earlier:\n${answerLines(questions, answers, (q) => q.question || q.header)}`
}

export const QUESTION_UNATTENDED_ANSWER =
  "Nobody is here to answer during this unattended run. Decide if it's safe to, otherwise leave the question in your closing summary."

export const QUESTION_HANDOFF_NOTE =
  "The user hasn't answered yet — they may be away. The question stays open on their screen and their answer will arrive as their next message, so there's nothing to do on it until then and no need to ask again. A one-line acknowledgment is enough."
