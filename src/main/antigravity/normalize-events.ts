// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentEvent } from '@shared/protocol'
import { busCompletion, isBusSend } from '../app-mcp-cards'
import type { ToolOutcome } from './step-cards'
import type { ToolRef } from './step-types'

export function updatedEvent(sessionId: string, actionId: string, o: Pick<ToolOutcome, 'status' | 'resultLabel' | 'images'>): AgentEvent {
  const extra = { ...(o.resultLabel !== undefined ? { resultLabel: o.resultLabel } : {}), ...(o.images ? { images: o.images } : {}) }
  return { type: 'action.updated', sessionId, actionId, status: o.status, ...extra }
}

export function completionEvents(
  sessionId: string,
  actionId: string,
  o: ToolOutcome,
  media?: (path: string, itemId: string) => string
): AgentEvent[] {
  const output = o.imagePath !== undefined ? (media?.(o.imagePath, actionId) ?? o.imagePath) : o.output
  return [
    ...(o.diff ? [{ type: 'diff.ready' as const, sessionId, actionId, change: o.diff }] : []),
    ...(output ? [{ type: 'output.delta' as const, sessionId, actionId, chunk: output, replace: true as const }] : []),
    updatedEvent(sessionId, actionId, o)
  ]
}

export function mcpOutcome(tool: ToolRef, itemId: string, outcome: ToolOutcome): ToolOutcome {
  if (!tool.serverName || outcome.status !== 'done') return outcome
  const call = { id: itemId, server: tool.serverName, tool: tool.name, args: tool.args, status: 'completed' as const }
  const result = outcome.output ?? ''
  if (!isBusSend(call)) return { ...outcome, output: result }
  const sent = busCompletion(call, result)
  return { status: sent.status, output: sent.output, resultLabel: sent.resultLabel, ...(sent.sent ? { sent: sent.sent } : {}) }
}
