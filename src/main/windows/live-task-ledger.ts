// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentEvent, TaskStatus } from '@shared/protocol'

type TaskStarted = Extract<AgentEvent, { type: 'task.started' }>
type WorkflowPlanEvent = Extract<AgentEvent, { type: 'workflow.plan' }>

const SETTLED: ReadonlySet<TaskStatus> = new Set(['completed', 'failed', 'stopped'])

export class LiveTaskLedger {
  private readonly starts = new Map<string, TaskStarted>()
  private readonly plans = new Map<string, WorkflowPlanEvent>()

  public constructor(private readonly now: () => number = Date.now) {}

  public observe(e: AgentEvent): void {
    switch (e.type) {
      case 'workflow.plan':
        this.plans.set(e.toolUseId, e)
        return
      case 'task.started':
        this.starts.set(key(e.sessionId, e.taskId), { ...e, startedAt: e.startedAt ?? this.now() })
        return
      case 'task.updated':
        if (e.patch.status !== undefined && SETTLED.has(e.patch.status)) this.forget(e.sessionId, e.taskId)
        return
      case 'task.notification':
        this.forget(e.sessionId, e.taskId)
        return
    }
  }

  public snapshot(): AgentEvent[] {
    return [...this.starts.values()].flatMap((start) => {
      const plan = start.toolUseId === undefined ? undefined : this.plans.get(start.toolUseId)
      return plan ? [plan, start] : [start]
    })
  }

  private forget(sessionId: string, taskId: string): void {
    const k = key(sessionId, taskId)
    const toolUseId = this.starts.get(k)?.toolUseId
    if (toolUseId !== undefined) this.plans.delete(toolUseId)
    this.starts.delete(k)
  }
}

const key = (sessionId: string, taskId: string): string => `${sessionId}:${taskId}`
