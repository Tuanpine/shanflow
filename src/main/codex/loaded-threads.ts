// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ServerNotification } from './server/protocol/ServerNotification'

export class LoadedThreads {
  private readonly loaded = new Map<string, number>()
  private readonly bareLoads = new Map<string, number>()

  public has(threadId: string, generation: number): boolean {
    return this.loaded.get(threadId) === generation
  }

  public bare(threadId: string, generation: number): boolean {
    return this.bareLoads.get(threadId) === generation
  }

  public mark(threadId: string, generation: number): void {
    this.bareLoads.delete(threadId)
    this.loaded.set(threadId, generation)
  }

  public markBare(threadId: string, generation: number): void {
    if (!this.has(threadId, generation)) this.bareLoads.set(threadId, generation)
  }

  public unmark(threadId: string): void {
    this.loaded.delete(threadId)
    this.bareLoads.delete(threadId)
  }

  public clear(): void {
    this.loaded.clear()
    this.bareLoads.clear()
  }
}

export function unloadedThreadOf(n: ServerNotification): string | undefined {
  if (n.method === 'thread/closed') return n.params.threadId
  if (n.method === 'thread/status/changed' && n.params.status.type === 'notLoaded') return n.params.threadId
  return undefined
}
