// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentQuestion } from '@shared/protocol'

export const SECRET_MASK = '••••••'

export function replyText(questions: AgentQuestion[], answers: string[][]): string {
  return questions.map((q, i) => `${q.question}\n→ ${(answers[i] ?? []).join(', ')}`).join('\n\n')
}

export function maskSecretAnswers(questions: AgentQuestion[], answers: string[][] | null): string[][] | null {
  if (!answers) return null
  return answers.map((a, i) => (questions[i]?.secret ? a.map(() => SECRET_MASK) : a))
}
