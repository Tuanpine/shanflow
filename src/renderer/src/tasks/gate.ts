// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { SessionTask } from '@shared/protocol'
import type { ThreadItem } from '../store/thread-types'

export interface OpenGate {
  requestId: string
  agentId?: string | undefined
  agentName?: string | undefined
}

export function firstOpenGate(
  items: readonly ThreadItem[] | undefined,
  tasks: Record<string, SessionTask> | undefined
): OpenGate | undefined {
  for (const it of items ?? []) {
    if (it.role !== 'permission' || it.status !== 'pending') continue
    const agentId = it.request.agentId
    const t = agentId ? tasks?.[agentId] : undefined
    const agentName = t?.description || t?.subagentType
    return { requestId: it.request.id, agentId, agentName }
  }
  return undefined
}

const agentIds = (t: SessionTask): string[] => t.workflowAgents?.flatMap((a) => (a.agentId ? [a.agentId] : [])) ?? []

const pendingByThread = new WeakMap<readonly ThreadItem[], boolean>()

export function hasPendingPermission(items: readonly ThreadItem[]): boolean {
  let pending = pendingByThread.get(items)
  if (pending === undefined) {
    pending = items.some((it) => it.role === 'permission' && it.status === 'pending')
    pendingByThread.set(items, pending)
  }
  return pending
}

export function runGate(
  items: readonly ThreadItem[] | undefined,
  tasks: Record<string, SessionTask> | undefined,
  run: SessionTask | undefined
): OpenGate | undefined {
  if (!items || !hasPendingPermission(items)) return undefined
  const own = new Set(run ? agentIds(run) : [])
  const others = new Set(Object.values(tasks ?? {}).filter((t) => t !== run).flatMap(agentIds))
  const ours = (id: string | undefined): boolean => id !== undefined && (own.has(id) || (!tasks?.[id] && !others.has(id)))
  return firstOpenGate(items.filter((it) => it.role !== 'permission' || ours(it.request.agentId)), tasks)
}
