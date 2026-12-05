// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ActionCard, AgentEvent, ModelId } from '@shared/protocol'
import { ChildItems } from './child-items'
import type { SpawnInfo, SubAgentsHost } from './features'
import type { KnownChild } from './known-children'
import { subAgentCard } from './subagent-cards'

export interface Task {
  readonly id: string
  readonly spawner: string
  readonly title: string
  readonly atMs: number
  readonly items: ChildItems
  readonly hidden: boolean
  readonly prompt?: string | undefined
  readonly agentPath?: string | undefined
  card: ActionCard
  ended: boolean
  rejoined: boolean
  tokens: number
  beatAt: number
  model?: ModelId | undefined
  agentType?: string | undefined
  read?: Promise<boolean> | undefined
  keepAlive?: ReturnType<typeof setInterval> | undefined
}

export function newTask(host: SubAgentsHost, spawn: SpawnInfo, known: KnownChild): Task {
  const id = spawn.childThreadId
  const { sessionId, turnId, cwd } = host
  const { spawner, title, prompt, agentType, model } = known
  const parent = spawner !== host.rootThreadId() ? spawner : undefined
  const hidden = host.latched()
  const items = new ChildItems({ sessionId, turnId, cwd, childThreadId: id })
  const card = { ...subAgentCard(id, title, parent), ...(agentType !== undefined ? { agentType } : {}) }
  const agentPath = spawn.item.type === 'subAgentActivity' ? spawn.item.agentPath : undefined
  return { id, spawner, title, prompt, agentPath, atMs: spawn.atMs, items, hidden, card, ended: hidden, rejoined: false, tokens: 0, beatAt: 0, agentType, model }
}

export function knownOf(task: Task): KnownChild {
  const { spawner, title, prompt, agentType, model } = task
  return { spawner, title, prompt, agentType, model }
}

export function announcement(sessionId: string, task: Task): AgentEvent[] {
  const { parentId } = task.card
  return [
    { type: 'action.started', sessionId, action: task.card },
    {
      type: 'task.started',
      sessionId,
      taskId: task.id,
      toolUseId: task.id,
      description: task.title,
      taskType: 'local_agent',
      ...(task.prompt !== undefined ? { prompt: task.prompt } : {}),
      ...(task.agentType !== undefined ? { subagentType: task.agentType } : {}),
      ...(task.agentPath !== undefined ? { agentPath: task.agentPath } : {}),
      ...(parentId !== undefined ? { parentToolUseId: parentId } : {})
    }
  ]
}
