// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { logger } from '../platform/logger'
import { adoptedGuidance } from './developer-instructions'
import type { RpcConnection } from './server/rpc'

export interface GuidedThreads {
  has(threadId: string): boolean
  add(threadId: string): void
}

const guidanceItem = (nextStepsOff: boolean) => ({
  type: 'message',
  role: 'developer',
  content: [{ type: 'input_text', text: adoptedGuidance(nextStepsOff) }]
})

const log = logger('codex/adopted')

export class AdoptedThreads {
  public constructor(private readonly guided: GuidedThreads) {}

  public async guide(rpc: RpcConnection, threadId: string, nextStepsOff = false): Promise<void> {
    if (this.guided.has(threadId)) return
    try {
      await rpc.request('thread/inject_items', { threadId, items: [guidanceItem(nextStepsOff)] })
      this.guided.add(threadId)
      log.info(`thread ${threadId} was started by another client: the app's guidance is now in its history`)
    } catch (err) {
      log.warn(`thread ${threadId}: the app's guidance was not added: ${err instanceof Error ? err.message : String(err)}`)
    }
  }
}
