// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ActionCard, SessionTask } from '@shared/protocol'
import type { ThreadItem } from '../store/thread-types'
import { taskKind } from './task-kind'
import { isRunCard } from './task-transcript'
import { isTaskLive, taskEndState } from './task-status'
import { isUserTurnStart } from './task-fold'

export type AgentStatus = 'ok' | 'run' | 'fail'

export interface SubAgentInfo {
  taskId: string
  type?: string | undefined
  tool?: string | undefined
  task: string
  status: AgentStatus
  toolCount: number
  steps: number
  hasRun: boolean
  drillable: boolean
  turn: number
  live?: SessionTask
  owned?: SessionTask[]
}

function agentStatusOfCard(card: ActionCard): AgentStatus {
  return card.status === 'error' ? 'fail' : card.status === 'running' ? 'run' : 'ok'
}

export function taskDotStatus(t: SessionTask): AgentStatus {
  const end = taskEndState(t)
  return end === 'live' ? 'run' : end === 'done' ? 'ok' : 'fail'
}

export function buildInfo(card: ActionCard, run: ThreadItem[] | undefined, turn = 0): SubAgentInfo {
  const toolCount = run ? run.filter((i) => i.role === 'action').length : 0
  return {
    taskId: card.id,
    type: card.agentType,
    tool: card.tool,
    task: card.subtitle || 'Sub-agent',
    status: agentStatusOfCard(card),
    toolCount,
    steps: run?.length ?? 0,
    hasRun: !!run?.length,
    drillable: true,
    turn
  }
}

export function topLevelAgents(
  thread: ThreadItem[],
  runs: Record<string, ThreadItem[]>,
  tasks?: Record<string, SessionTask>
): SubAgentInfo[] {
  const roster = new RosterBuilder()
  roster.addCards(thread, runs)
  if (tasks) roster.addTasks(Object.values(tasks))
  return roster.build()
}

export function taskInfo(t: SessionTask, turn = 0): SubAgentInfo {
  return {
    taskId: t.taskId,
    type: t.subagentType,
    task: t.description || 'Sub-agent',
    status: taskDotStatus(t),
    toolCount: t.usage?.toolUses ?? 0,
    steps: 0,
    hasRun: false,
    drillable: true,
    turn: t.turnOrdinal ?? turn,
    live: t
  }
}

class RosterBuilder {
  private readonly rows: SubAgentInfo[] = []
  private readonly rowByToolUse = new Map<string, SubAgentInfo>()
  private readonly parentOf = new Map<string, string>()
  private turn = 0

  public addCards(thread: ThreadItem[], runs: Record<string, ThreadItem[]>): void {
    for (const it of thread) {
      if (isUserTurnStart(it)) this.turn++
      if (it.role !== 'action' || !isRunCard(it.card)) continue
      if (it.card.parentId) this.parentOf.set(it.card.id, it.card.parentId)
      else this.addRow(buildInfo(it.card, runs[it.card.id], this.turn), it.card.id)
    }
  }

  public addTasks(tasks: SessionTask[]): void {
    for (const t of tasks) if (t.toolUseId && t.parentToolUseId) this.parentOf.set(t.toolUseId, t.parentToolUseId)
    const owned: SessionTask[] = []
    for (const t of tasks) {
      const row = t.toolUseId ? this.rowByToolUse.get(t.toolUseId) : undefined
      if (row) mergeLive(row, t)
      else if ((t.toolUseId && this.parentOf.has(t.toolUseId)) || t.ownedBySubagent) owned.push(t)
      else this.addRow(taskInfo(t, this.turn), t.toolUseId)
    }
    for (const t of owned) this.fileOwned(t)
  }

  public build(): SubAgentInfo[] {
    return this.rows
  }

  private addRow(info: SubAgentInfo, toolUseId: string | undefined): void {
    this.rows.push(info)
    if (toolUseId) this.rowByToolUse.set(toolUseId, info)
  }

  private fileOwned(t: SessionTask): void {
    const traced = t.toolUseId ? this.ownerRow(t.toolUseId) : undefined
    const row = traced ?? (t.ownedBySubagent ? this.workflowRunningAt(t.startedAt) : undefined)
    if (!row) this.addRow(taskInfo(t, this.turn), t.toolUseId)
    else if (row.owned) row.owned.push(t)
    else row.owned = [t]
  }

  private workflowRunningAt(at: number | undefined): SubAgentInfo | undefined {
    const workflows = this.rows.filter((r) => taskKind(r.live, r.tool) === 'workflow')
    const owner = workflowRunningAt(at, workflows.flatMap((r) => (r.live ? [r.live] : [])))
    return workflows.find((r) => r.live === owner)
  }

  private ownerRow(toolUseId: string): SubAgentInfo | undefined {
    const seen = new Set<string>()
    for (let id = this.parentOf.get(toolUseId); id !== undefined && !seen.has(id); id = this.parentOf.get(id)) {
      const row = this.rowByToolUse.get(id)
      if (row) return row
      seen.add(id)
    }
    return undefined
  }
}

function workflowRunningAt(at: number | undefined, workflows: readonly SessionTask[]): SessionTask | undefined {
  if (at === undefined) return undefined
  let owner: SessionTask | undefined
  let ownerStart = -Infinity
  for (const w of workflows) {
    if (w.startedAt === undefined || w.startedAt > at) continue
    const end = w.endTime ?? (isTaskLive(w) ? undefined : w.updatedAt)
    if (end !== undefined && end < at) continue
    if (w.startedAt > ownerStart) {
      owner = w
      ownerStart = w.startedAt
    }
  }
  return owner
}

export function rosterRowKey(t: SessionTask, tasks: readonly SessionTask[]): string {
  let top = t
  const seen = new Set([t])
  for (let parent = t.parentToolUseId; parent !== undefined; parent = top.parentToolUseId) {
    const owner = tasks.find((o) => o.toolUseId === parent)
    if (!owner) return parent
    if (seen.has(owner)) break
    seen.add(owner)
    top = owner
  }
  if (top === t && t.ownedBySubagent)
    top = workflowRunningAt(t.startedAt, tasks.filter((w) => taskKind(w) === 'workflow')) ?? t
  return top.toolUseId ?? top.taskId
}

function mergeLive(row: SubAgentInfo, t: SessionTask): void {
  row.status = taskDotStatus(t)
  row.live = t
  if (!row.type && t.subagentType) row.type = t.subagentType
}
