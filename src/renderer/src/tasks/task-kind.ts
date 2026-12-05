// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { SessionTask } from '@shared/protocol'
import { assertNever } from '../components/lib/assertNever'

export type TaskKind = 'subagent' | 'command' | 'monitor' | 'workflow' | 'remote'

export function taskKind(task?: SessionTask, spawningTool?: string): TaskKind {
  if (spawningTool === 'Monitor') return 'monitor'
  if (spawningTool === 'Workflow' || task?.workflowName) return 'workflow'
  if (task?.taskType === undefined) return 'subagent'
  switch (task.taskType) {
    case 'local_workflow':
      return 'workflow'
    case 'local_bash':
      return 'command'
    case 'remote_agent':
      return 'remote'
    case 'local_agent':
      return 'subagent'
    default:
      return assertNever(task.taskType)
  }
}

export function taskKindLabel(kind: TaskKind): string {
  switch (kind) {
    case 'subagent':
      return 'Sub-agent'
    case 'command':
      return 'Background command'
    case 'monitor':
      return 'Monitor'
    case 'workflow':
      return 'Workflow'
    case 'remote':
      return 'Remote agent'
    default:
      return assertNever(kind)
  }
}

export function taskDisplayLabel(task: SessionTask, spawningTool?: string): string {
  return task.workflowName ?? taskKindLabel(taskKind(task, spawningTool))
}

export function badgeClass(type?: string): string {
  const t = (type ?? '').toLowerCase()
  if (t.includes('explore') || t.includes('search')) return 'explore'
  if (t.includes('plan') || t.includes('architect')) return 'plan'
  if (t.includes('bash') || t.includes('test') || t.includes('command')) return 'bash'
  return 'general'
}

export function taskBadgeClass(kind: TaskKind, agentType?: string): string {
  return kind === 'command' || kind === 'monitor' ? 'bash' : badgeClass(agentType)
}
