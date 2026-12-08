// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentEngine, TaskEndStatus, WakeKind, WakeTask } from '@shared/protocol'
import { ENGINE_NAME, ENGINE_NAMES_RE, engineByName } from '@shared/engines'

const ON_ENGINE = new RegExp(`" on (${ENGINE_NAMES_RE}) (?:completed|failed|was stopped)$`)

const QUOTED_TITLE = /"(.+?)"(?=\s|$)/
const TASK_ID_LIST = /\. Task ids: .*$/

function kindOf(summary: string): WakeKind {
  const lead = summary.split('"', 1)[0]!
  if (/workflow/i.test(lead)) return 'workflow'
  return /\bagent\b/i.test(lead) ? 'agent' : 'command'
}

const endStatus = (raw: string): TaskEndStatus =>
  raw === 'failed' ? 'failed' : raw === 'stopped' || raw === 'killed' ? 'stopped' : 'completed'

export function wakeTask(f: {
  taskId: string
  toolUseId?: string | undefined
  status: string
  summary: string
  durationMs?: number | undefined
  phases?: number | undefined
  agents?: number | undefined
}): WakeTask {
  return {
    taskId: f.taskId,
    ...(f.toolUseId ? { toolUseId: f.toolUseId } : {}),
    kind: kindOf(f.summary),
    title: QUOTED_TITLE.exec(f.summary)?.[1] ?? f.summary.replace(TASK_ID_LIST, ''),
    status: endStatus(f.status),
    ...(f.durationMs !== undefined ? { durationMs: f.durationMs } : {}),
    ...(f.phases ? { phases: f.phases } : {}),
    ...(f.agents ? { agents: f.agents } : {}),
    ...engineOf(f.summary)
  }
}

function engineOf(summary: string): Pick<WakeTask, 'engine'> {
  const name = ON_ENGINE.exec(summary)?.[1]
  return name ? { engine: engineByName(name) ?? 'claude' } : {}
}

const tag = (block: string, name: string): string | undefined =>
  new RegExp(`<${name}>([\\s\\S]*?)</${name}>`).exec(block)?.[1]?.trim()

export function wakeTasksFromText(text: string): WakeTask[] {
  return text
    .split('<task-notification>')
    .slice(1)
    .map((block) => {
      const head = block.split('<result>', 1)[0]!
      const ms = Number(tag(block, 'duration_ms'))
      const agents = Number(tag(block, 'agent_count'))
      return wakeTask({
        taskId: tag(head, 'task-id') ?? '',
        toolUseId: tag(head, 'tool-use-id'),
        status: tag(head, 'status') ?? '',
        summary: tag(head, 'summary') ?? '',
        durationMs: Number.isFinite(ms) && ms > 0 ? ms : undefined,
        agents: Number.isFinite(agents) ? agents : undefined
      })
    })
}

const NOTIFICATION_OPEN = '<task-notification>'

export const isTaskNotification = (text: string): boolean => text.trimStart().startsWith(NOTIFICATION_OPEN)

const ENDED: Record<TaskEndStatus, string> = { completed: 'completed', failed: 'failed', stopped: 'was stopped' }

export interface CrossAgentEnd {
  taskId: string
  title: string
  engine: AgentEngine
  status: TaskEndStatus
  result: string
  durationMs: number
}

export function buildTaskNotification(end: CrossAgentEnd): string {
  return [
    NOTIFICATION_OPEN,
    `<task-id>${end.taskId}</task-id>`,
    `<status>${end.status}</status>`,
    `<duration_ms>${end.durationMs}</duration_ms>`,
    `<summary>Agent "${end.title}" on ${ENGINE_NAME[end.engine]} ${ENDED[end.status]}</summary>`,
    `<result>${end.result}</result>`,
    '</task-notification>'
  ].join('\n')
}
