// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { logger } from '../platform/logger'
import type { LoadedThreads } from './loaded-threads'
import type { CodexServerHandle } from './server/supervisor'

export interface ThreadUnsubscribeParts {
  supervisor: { current(): CodexServerHandle | undefined }
  loaded: LoadedThreads
}

const log = logger('codex/engine')

export class ThreadUnsubscriber {
  private readonly drops = new Map<string, number>()

  public constructor(private readonly parts: ThreadUnsubscribeParts) {}

  public keepDropped(threadId: string): boolean {
    const handle = this.loadedOn(threadId)
    if (handle) this.drops.set(threadId, handle.generation)
    return handle !== undefined
  }

  public loadedOn(threadId: string): CodexServerHandle | undefined {
    const handle = this.parts.supervisor.current()
    if (!handle) return undefined
    const { loaded } = this.parts
    const on = loaded.has(threadId, handle.generation) || loaded.bare(threadId, handle.generation) || this.drops.get(threadId) === handle.generation
    return on ? handle : undefined
  }

  public async release(handle: CodexServerHandle, threadId: string, family: string[]): Promise<void> {
    this.parts.loaded.unmark(threadId)
    this.drops.delete(threadId)
    for (const id of family) await unsubscribeOne(handle, id)
  }

  public clear(): void {
    this.drops.clear()
  }
}

async function unsubscribeOne(handle: CodexServerHandle, threadId: string): Promise<void> {
  try {
    const { status } = await handle.rpc.request('thread/unsubscribe', { threadId })
    log.info(`idle thread ${threadId}: ${status}`)
  } catch (err) {
    log.warn(`thread/unsubscribe ${threadId}: ${err instanceof Error ? err.message : String(err)}`)
  }
}
