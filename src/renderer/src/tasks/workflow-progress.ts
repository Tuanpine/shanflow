// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { SessionTask, SupportedModel, WfLogLine, WorkflowAgentProgress } from '@shared/protocol'
import { formatStopwatch, tokensShort } from '../components/lib/format'
import { modelFactLabel } from '../components/lib/model-label'

export function positionOfPhaseIndex(phaseIndex: number): number {
  return phaseIndex - 1
}

export function workflowAgentsByPosition(
  task: SessionTask | undefined
): Map<number, WorkflowAgentProgress[]> {
  const byPosition = new Map<number, WorkflowAgentProgress[]>()
  for (const a of dedupedAgents(task)) {
    if (a.phaseIndex === undefined) continue
    const position = positionOfPhaseIndex(a.phaseIndex)
    const list = byPosition.get(position) ?? []
    list.push(a)
    byPosition.set(position, list)
  }
  return byPosition
}

export function loosePhaseAgents(
  task: SessionTask | undefined,
  phaseCount: number
): WorkflowAgentProgress[] {
  return dedupedAgents(task).filter((a) => {
    if (a.phaseIndex === undefined) return true
    const position = positionOfPhaseIndex(a.phaseIndex)
    return position < 0 || position >= phaseCount
  })
}

export function workflowAgent(
  task: SessionTask | undefined,
  index: number
): WorkflowAgentProgress | undefined {
  return dedupedAgents(task).find((a) => a.index === index)
}

function dedupedAgents(task: SessionTask | undefined): WorkflowAgentProgress[] {
  const byIndex = new Map<number, WorkflowAgentProgress>()
  for (const a of task?.workflowAgents ?? []) byIndex.set(a.index, a)
  return [...byIndex.values()].sort((x, y) => x.index - y.index)
}

export function wfModelLabel(raw: string, supported: SupportedModel[]): string | undefined {
  return modelFactLabel(raw, supported) ?? modelFactLabel(raw.replace(/-\d{8}$/, ''), supported)
}

export function workflowModelReading(
  task: SessionTask | undefined,
  supported: SupportedModel[]
): string | undefined {
  const labels: string[] = []
  for (const a of dedupedAgents(task)) {
    if (a.model === undefined) continue
    const label = wfModelLabel(a.model, supported)
    if (label !== undefined && !labels.includes(label)) labels.push(label)
  }
  if (labels.length === 0) return undefined
  return labels.length <= 2 ? labels.join(' · ') : `Mixed · ${labels.length} models`
}

export function agentPhasePosition(task: SessionTask | undefined): number {
  let max = -1
  for (const a of task?.workflowAgents ?? [])
    if (a.phaseIndex !== undefined) max = Math.max(max, positionOfPhaseIndex(a.phaseIndex))
  return max
}

export function taskPhasePosition(
  task: SessionTask | undefined,
  phases: readonly string[]
): number {
  const reported = agentPhasePosition(task)
  if (reported < 0) return phasePosition(task?.logLines, phases)
  return phases.length > 0 ? Math.min(reported, phases.length - 1) : reported
}

export function phaseReading(task: SessionTask | undefined, phases: readonly string[]): string | undefined {
  const n = phases.length
  const pos = taskPhasePosition(task, phases)
  if (n > 0) return pos >= 0 ? `phase ${pos + 1} of ${n}` : `phase — of ${n}`
  return pos >= 0 ? `phase ${pos + 1}` : undefined
}

export function phasePosition(
  logLines: readonly WfLogLine[] | undefined,
  phases: readonly string[]
): number {
  const n = phases.length
  if (n === 0 || !logLines?.length) return -1
  for (let i = logLines.length - 1; i >= 0; i--) {
    const text = logLines[i]!.text
    const nums = [...text.matchAll(/phase\s+(\d+)/gi)].map((m) => Number(m[1]))
    if (nums.length) return Math.min(Math.max(...nums), n) - 1
    const lower = text.toLowerCase()
    for (let p = n - 1; p >= 0; p--) {
      const title = phases[p]!.toLowerCase().trim()
      if (title && lower.includes(title)) return p
    }
  }
  return -1
}

export type PhaseFill = 'done' | 'live' | 'todo'

export function phaseFills(position: number, phaseCount: number): PhaseFill[] {
  return Array.from({ length: phaseCount }, (_, j) =>
    j < position ? 'done' : j === position ? 'live' : 'todo'
  )
}

export function phaseSpineFills(
  task: SessionTask | undefined,
  phases: readonly string[]
): PhaseFill[] {
  const n = phases.length
  if (task?.status === 'completed') return Array.from({ length: n }, () => 'done')
  const known = taskPhasePosition(task, phases)
  const position = known < 0 && task?.startedAt !== undefined ? 0 : known
  const byPosition = workflowAgentsByPosition(task)
  return phaseFills(position, n).map((fill, j) =>
    fill === 'done' && byPosition.get(j)?.some(isUnfinished) ? 'live' : fill
  )
}

const isUnfinished = (a: WorkflowAgentProgress): boolean =>
  a.state === 'queued' || a.state === 'running'

export type AgentRowStatus = 'queue' | 'run' | 'done' | 'fail' | 'skip' | 'stop'

export function workflowAgentRowStatus(
  a: WorkflowAgentProgress,
  workflowLive: boolean,
  completed = false
): AgentRowStatus {
  switch (a.state) {
    case 'done':
      return 'done'
    case 'failed':
      return 'fail'
    case 'skipped':
      return 'skip'
    default:
      if (completed) return a.state === 'queued' ? 'skip' : 'done'
      if (!workflowLive) return 'stop'
      return a.state === 'queued' ? 'queue' : 'run'
  }
}

export const STATUS_WORD: Record<AgentRowStatus, string> = {
  queue: 'Queued',
  run: 'Running',
  done: 'Completed',
  fail: 'Failed',
  skip: 'Skipped',
  stop: 'Stopped'
}

function agentTime(a: WorkflowAgentProgress, at: number | undefined): string | undefined {
  if (a.durationMs !== undefined) return formatStopwatch(a.durationMs)
  if (a.startedAt !== undefined && at !== undefined) return formatStopwatch(at - a.startedAt)
  return undefined
}

export function agentFigures(a: WorkflowAgentProgress, st: AgentRowStatus, at: number | undefined) {
  if (st === 'queue' || st === 'skip') return { tokens: undefined, tools: undefined, time: undefined }
  return {
    tokens: a.tokens !== undefined ? tokensShort(a.tokens) : undefined,
    tools: a.toolCalls,
    time: agentTime(a, st === 'run' || st === 'stop' ? at : undefined)
  }
}
