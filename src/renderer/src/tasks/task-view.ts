// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentEngine, SessionTask, SubAgentMeta } from '@shared/protocol'
import type { ThreadItem } from '../store/thread-types'
import { buildInfo, topLevelAgents, type SubAgentInfo } from './roster-agents'
import { taskDisplayLabel, taskKind, taskKindLabel, type TaskKind } from './task-kind'
import { findTask } from './task-fold'
import { isTaskLive, isTaskRunning } from './task-status'
import { collectTaskCards, delegatedPrompt, returnedResult, taskOutput, transcriptItems } from './task-transcript'

export interface TaskSessionData {
  thread: ThreadItem[]
  runs: Record<string, ThreadItem[]>
  meta: Record<string, SubAgentMeta>
  tasks: Record<string, SessionTask> | undefined
}

export interface TaskLive {
  currentId: string
  liveTask: SessionTask | undefined
  liveRunning: boolean
  agents: SubAgentInfo[]
  owned: SessionTask[]
  ownedLive: SessionTask[]
}

export function taskLive(data: TaskSessionData, stack: string[]): TaskLive | undefined {
  const currentId = stack[stack.length - 1]
  if (currentId === undefined) return undefined
  const { tasks } = data
  const liveTask = findTask(tasks, currentId)
  const agents = topLevelAgents(data.thread, data.runs, tasks)
  const owned = agents.find((a) => a.taskId === currentId)?.owned ?? []
  return {
    currentId,
    liveTask,
    liveRunning: isTaskRunning(liveTask),
    agents,
    owned,
    ownedLive: owned.filter(isTaskLive)
  }
}

export interface TaskView extends TaskLive {
  kind: TaskKind
  info: SubAgentInfo | undefined
  taskOnly: boolean
  subject: string
  heading: string
  title: string
  command: string | undefined
  prompt: string | undefined
  result: string | undefined
  transcript: ThreadItem[]
  meta: SubAgentMeta | undefined
  parentName: string | undefined
}

function subjectOf(kind: TaskKind, type: string | undefined, title: string, liveTask: SessionTask | undefined): string {
  if (kind === 'subagent' || kind === 'remote') return type ?? title
  return liveTask?.workflowName ?? title
}

function parentNameOf(data: TaskSessionData, stack: string[], cards: ReturnType<typeof collectTaskCards>): string | undefined {
  const parentId = stack[stack.length - 2]
  if (!parentId) return undefined
  const card = cards.get(parentId)
  return card?.agentType ?? card?.subtitle ?? data.tasks?.[parentId]?.description ?? 'task'
}

function isKnownRoot(root: string | undefined, cards: ReturnType<typeof collectTaskCards>, tasks: TaskSessionData['tasks']): boolean {
  return root !== undefined && (cards.has(root) || !!tasks?.[root])
}

function resultOf(data: TaskSessionData, live: TaskLive, run: ThreadItem[] | undefined): string | undefined {
  const settled = live.liveTask && !live.liveRunning ? live.liveTask.summary : undefined
  return returnedResult(run) ?? taskOutput(data.thread, data.runs, live.currentId) ?? settled
}

export function deriveTaskView(
  data: TaskSessionData,
  stack: string[],
  live: TaskLive | undefined = taskLive(data, stack)
): TaskView | undefined {
  if (!live) return undefined
  const cards = collectTaskCards(data.thread, data.runs)
  if (!isKnownRoot(stack[0], cards, data.tasks)) return undefined
  const { currentId, liveTask } = live
  const card = cards.get(currentId)
  const kind = taskKind(liveTask, card?.tool)
  const info = card ? buildInfo(card, data.runs[currentId]) : undefined
  const type = info?.type ?? liveTask?.subagentType ?? (liveTask ? taskDisplayLabel(liveTask, card?.tool) : undefined)
  const title = info?.task ?? liveTask?.description ?? 'Background task'
  const subject = subjectOf(kind, type, title, liveTask)
  const shell = kind === 'command' || kind === 'monitor'
  const run = data.runs[currentId]
  return {
    ...live,
    kind,
    info,
    taskOnly: !card && !!liveTask,
    subject,
    heading: shell ? taskKindLabel(kind) : subject,
    title,
    command: shell ? liveTask?.command : undefined,
    prompt: delegatedPrompt(run) ?? card?.prompt ?? liveTask?.prompt,
    result: resultOf(data, live, run),
    transcript: transcriptItems(run),
    meta: data.meta[currentId],
    parentName: parentNameOf(data, stack, cards)
  }
}

export function effortTarget(live: TaskLive | undefined): { id: string | undefined; version: string } {
  const t = live?.liveTask
  const id = t ? (t.taskType === 'local_agent' ? t.taskId : undefined) : live?.currentId
  return { id, version: `${t?.status}:${t?.progressAt ?? 0}` }
}

const EFFORT_LABEL: Record<string, string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  xhigh: 'Extra',
  max: 'Max'
}

export function effortLabel(level: string): string {
  return EFFORT_LABEL[level] ?? level
}

const REDIRECT: Record<AgentEngine, (subject: string, task: Pick<SessionTask, 'taskId' | 'agentPath'>) => string> = {
  claude: (subject, task) => `Redirect the ${subject} background task (task_id: ${task.taskId}): `,
  codex: (subject, task) => `Redirect the ${subject} agent (agent: ${task.agentPath ?? task.taskId}): `,
  antigravity: (subject, task) => `Use send_message to tell the ${subject} sub-agent (${task.taskId}): `
}

export function redirectPrefill(engine: AgentEngine, subject: string, task: Pick<SessionTask, 'taskId' | 'agentPath'>): string {
  return REDIRECT[engine](subject, task)
}

export function shellTask(view: TaskView): SessionTask | undefined {
  return view.kind === 'command' || view.kind === 'monitor' ? view.liveTask : undefined
}
