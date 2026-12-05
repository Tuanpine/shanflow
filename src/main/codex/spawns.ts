// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { SpawnInfo } from './features'
import type { ServerNotification } from './server/protocol/ServerNotification'
import { reopenedBy } from './subagent-cards'

export function spawnsOf(n: ServerNotification): SpawnInfo[] {
  if (n.method === 'item/started') {
    const { item, threadId, startedAtMs } = n.params
    if (item.type !== 'subAgentActivity' || item.kind !== 'started') return []
    return [{ childThreadId: item.agentThreadId, spawnerThreadId: threadId, atMs: startedAtMs, item }]
  }
  if (n.method !== 'item/completed') return []
  const { item, completedAtMs } = n.params
  if (item.type !== 'collabAgentToolCall' || item.tool !== 'spawnAgent') return []
  return item.receiverThreadIds.map((childThreadId) => ({ childThreadId, spawnerThreadId: item.senderThreadId, atMs: completedAtMs, item }))
}

export function reengagementsOf(n: ServerNotification): SpawnInfo[] {
  if (n.method !== 'item/started' && n.method !== 'item/completed') return []
  const { item, threadId } = n.params
  if (item.type !== 'subAgentActivity' && item.type !== 'collabAgentToolCall') return []
  const atMs = n.method === 'item/started' ? n.params.startedAtMs : n.params.completedAtMs
  return reopenedBy(item).map((childThreadId) => ({ childThreadId, spawnerThreadId: threadId, atMs, item }))
}
