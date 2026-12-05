// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ProjectHookInfo } from '@shared/protocol'

export const HOOK_REGISTRY = [
  'PreToolUse',
  'PostToolUse',
  'PostToolUseFailure',
  'PostToolBatch',
  'PermissionRequest',
  'UserPromptSubmit',
  'UserPromptExpansion',
  'Stop',
  'SubagentStart',
  'SubagentStop',
  'PreCompact',
  'Notification',
  'SessionStart',
  'SessionEnd',
  'Setup',
  'TeammateIdle',
  'TaskCompleted',
  'ConfigChange',
  'WorktreeCreate',
  'WorktreeRemove',
  'MessageDisplay'
] as const

export type HookEvent = (typeof HOOK_REGISTRY)[number]

export interface HookGroup {
  readonly event: string
  readonly hooks: readonly ProjectHookInfo[]
  readonly unknown: boolean
}

export interface GroupedHooks {
  readonly configured: readonly HookGroup[]
  readonly unknown: readonly HookGroup[]
  readonly emptyEvents: readonly string[]
}

export function groupHooks(hooks: readonly ProjectHookInfo[]): GroupedHooks {
  const byEvent = new Map<string, ProjectHookInfo[]>()
  for (const h of hooks) {
    const list = byEvent.get(h.event)
    if (list) list.push(h)
    else byEvent.set(h.event, [h])
  }

  const registry = new Set<string>(HOOK_REGISTRY)
  const configured: HookGroup[] = []
  const emptyEvents: string[] = []
  for (const event of HOOK_REGISTRY) {
    const eventHooks = byEvent.get(event)
    if (eventHooks && eventHooks.length > 0) configured.push({ event, hooks: eventHooks, unknown: false })
    else emptyEvents.push(event)
  }

  const unknown: HookGroup[] = []
  for (const [event, eventHooks] of byEvent) {
    if (!registry.has(event)) unknown.push({ event, hooks: eventHooks, unknown: true })
  }

  return { configured, unknown, emptyEvents }
}
