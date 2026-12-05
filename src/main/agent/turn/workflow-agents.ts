// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { WorkflowAgentProgress, WorkflowAgentState } from '@shared/protocol'
import { logger } from '../../platform/logger'
import type { WorkflowProgressEntryWire } from './sdk-frames'

const log = logger('agent/workflow-agents')

function agentFigures(e: WorkflowProgressEntryWire): Partial<WorkflowAgentProgress> {
  const f: Partial<WorkflowAgentProgress> = {}
  if (e.phaseIndex !== undefined) f.phaseIndex = e.phaseIndex
  if (e.agentId !== undefined) f.agentId = e.agentId
  if (e.error !== undefined && e.skipped !== true) f.error = e.error
  if (e.model !== undefined) f.model = e.model
  if (e.startedAt !== undefined) f.startedAt = e.startedAt
  if (e.promptPreview !== undefined) f.promptPreview = e.promptPreview
  if (e.tokens !== undefined) f.tokens = e.tokens
  if (e.toolCalls !== undefined) f.toolCalls = e.toolCalls
  if (e.durationMs !== undefined) f.durationMs = e.durationMs
  if (e.resultPreview !== undefined) f.resultPreview = e.resultPreview
  if (e.cached === true) f.cached = true
  return f
}

const warnedAgentStates = new Set<string>()

function agentState(e: WorkflowProgressEntryWire): WorkflowAgentState {
  switch (e.state) {
    case 'start':
      return e.queuedAt !== undefined && e.startedAt === undefined ? 'queued' : 'running'
    case 'progress':
      return 'running'
    case 'error':
      return e.skipped === true ? 'skipped' : 'failed'
    case 'done':
      return 'done'
  }
  const raw = String(e.state)
  if (!warnedAgentStates.has(raw)) {
    warnedAgentStates.add(raw)
    log.error(`unknown workflow agent state "${raw}" — settling to done; widen WorkflowAgentState`)
  }
  return 'done'
}

export function mapWorkflowAgents(
  entries: WorkflowProgressEntryWire[] | undefined
): WorkflowAgentProgress[] | undefined {
  if (entries === undefined) return undefined
  const agents: WorkflowAgentProgress[] = []
  for (const e of entries) {
    if (e.type !== 'workflow_agent' || typeof e.label !== 'string') continue
    agents.push({
      index: e.index ?? agents.length + 1,
      label: e.label,
      phaseTitle: e.phaseTitle ?? '',
      state: agentState(e),
      ...agentFigures(e)
    })
  }
  return agents
}

export function workflowShape(entries: WorkflowProgressEntryWire[]): { phases: number; agents: number } {
  const count = (type: string): number => entries.filter((e) => e.type === type).length
  return { phases: count('workflow_phase'), agents: count('workflow_agent') }
}
