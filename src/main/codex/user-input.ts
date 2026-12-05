// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentQuestion } from '@shared/protocol'
import type { ServerRequest } from './server/protocol/ServerRequest'
import type { ToolRequestUserInputAnswer } from './server/protocol/v2/ToolRequestUserInputAnswer'
import type { ToolRequestUserInputParams } from './server/protocol/v2/ToolRequestUserInputParams'
import type { ToolRequestUserInputResponse } from './server/protocol/v2/ToolRequestUserInputResponse'
import type { ServerRequestReply } from './server/rpc'

export type UserInputRequest = Extract<ServerRequest, { method: 'item/tool/requestUserInput' }>

export function toAgentQuestions(p: ToolRequestUserInputParams): AgentQuestion[] {
  return p.questions.map((q) => ({
    header: q.header,
    question: q.question,
    options: (q.options ?? []).map((o) => ({ label: o.label, ...(o.description ? { description: o.description } : {}) })),
    multiSelect: false,
    allowOther: q.isOther || !q.options?.length,
    secret: q.isSecret
  }))
}

export function userInputReply(p: ToolRequestUserInputParams, answers: string[][] | null): ServerRequestReply {
  const byId: Record<string, ToolRequestUserInputAnswer> = {}
  if (answers !== null) p.questions.forEach((q, i) => (byId[q.id] = { answers: answers[i] ?? [] }))
  return { result: { answers: byId } satisfies ToolRequestUserInputResponse }
}
