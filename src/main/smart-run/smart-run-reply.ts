// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentEvent } from '@shared/protocol'

type AnalysisEvent = Extract<AgentEvent, { type: 'smartrun.analysis' }>

export type ReplyFields = Omit<AnalysisEvent, 'type' | 'projectId' | 'runId' | 'stream'>
export type ReplyKind = 'analysis' | 'steer' | 'diagnose' | 'prompt-assist'
export type Reply = (fields: ReplyFields) => void

let replySeq = 0

export function openReply(
  emit: (e: AgentEvent) => void,
  target: { projectId: string; runId: string },
  kind: ReplyKind
): Reply {
  const stream = `${kind}-${++replySeq}`
  return (fields) => emit({ type: 'smartrun.analysis', ...target, stream, ...fields })
}
