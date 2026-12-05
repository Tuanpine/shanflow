// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentEvent, AgentQuestion, HistoryItem, QuestionAnswer } from '@shared/protocol'
import { maskSecretAnswers, replyText } from '@shared/question-mask'
import type { AnsweredQuestionEntry } from '../../ports'

interface Asked {
  questions: AgentQuestion[]
  sending: boolean
}

export interface AsyncAnswerOut {
  send(sessionId: string, text: string, answer: QuestionAnswer): void
  record(sessionId: string, entry: AnsweredQuestionEntry): void
  count(kind: 'question.answered' | 'question.dismissed'): void
}

export class AsyncQuestions {
  private readonly open = new Map<string, Map<string, Asked>>()

  public constructor(
    private readonly emit: (event: AgentEvent) => void,
    private readonly out: AsyncAnswerOut
  ) {}

  public asked(sessionId: string, requestId: string, questions: AgentQuestion[]): void {
    this.of(sessionId).set(requestId, { questions, sending: false })
  }

  public answer(sessionId: string, requestId: string, answers: string[][] | null): void {
    const open = this.open.get(sessionId)
    const asked = open?.get(requestId)
    if (!asked || asked.sending) return
    const at = Date.now()
    if (!answers) {
      open!.delete(requestId)
      this.out.record(sessionId, { toolUseId: requestId, questions: asked.questions, answers: null, at })
      return this.out.count('question.dismissed')
    }
    const masked = maskSecretAnswers(asked.questions, answers)!
    asked.sending = true
    try {
      this.out.send(sessionId, replyText(asked.questions, answers), { questions: asked.questions, answers: masked })
    } catch (err) {
      asked.sending = false
      throw err
    }
    this.out.record(sessionId, { toolUseId: requestId, questions: asked.questions, answers: masked, at })
    this.out.count('question.answered')
  }

  public replied(sessionId: string): void {
    const open = this.open.get(sessionId)
    if (!open) return
    this.open.delete(sessionId)
    for (const requestId of open.keys()) this.emit({ type: 'gate.cancelled', sessionId, requestId, reason: 'replied' })
  }

  public drop(sessionId: string): void {
    this.open.delete(sessionId)
  }

  public seed(sessionId: string, items: HistoryItem[]): void {
    for (const item of items) {
      if (item.kind !== 'question' || item.replied || item.answers !== undefined) continue
      if (this.open.get(sessionId)?.has(item.id)) continue
      this.asked(sessionId, item.id, item.questions)
    }
  }

  private of(sessionId: string): Map<string, Asked> {
    const known = this.open.get(sessionId)
    if (known) return known
    const fresh = new Map<string, Asked>()
    this.open.set(sessionId, fresh)
    return fresh
  }
}
