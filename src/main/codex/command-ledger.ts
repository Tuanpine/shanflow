// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { unloadedThreadOf } from './loaded-threads'
import type { ServerNotification } from './server/protocol/ServerNotification'
import type { ItemStartedNotification } from './server/protocol/v2/ItemStartedNotification'

export interface ReapTarget {
  threadId: string
  itemId: string
  command: string
  actions: string[]
  startedAtMs: number
  cwd?: string | undefined
}

export class CommandLedger {
  private readonly open = new Map<string, Map<string, ReapTarget>>()

  public observe(n: ServerNotification): void {
    if (n.method === 'item/started') this.started(n.params)
    else if (n.method === 'item/completed') this.open.get(n.params.threadId)?.delete(n.params.item.id)
    const unloaded = unloadedThreadOf(n)
    if (unloaded !== undefined) this.open.delete(unloaded)
  }

  public clear(): void {
    this.open.clear()
  }

  public openIn(threadIds: string[]): ReapTarget[] {
    return threadIds.flatMap((threadId) => [...(this.open.get(threadId)?.values() ?? [])])
  }

  public openOutside(threadIds: string[]): ReapTarget[] {
    const inside = new Set(threadIds)
    return [...this.open].filter(([threadId]) => !inside.has(threadId)).flatMap(([, items]) => [...items.values()])
  }

  private started({ item, threadId, startedAtMs }: ItemStartedNotification): void {
    if (item.type !== 'commandExecution') return
    const items = this.open.get(threadId) ?? new Map<string, ReapTarget>()
    this.open.set(threadId, items)
    items.set(item.id, {
      threadId,
      itemId: item.id,
      command: item.command,
      actions: item.commandActions.map((action) => action.command),
      startedAtMs,
      cwd: item.cwd
    })
  }
}
