// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ModelId } from '@shared/protocol'
import type { Turn } from './server/protocol/v2/Turn'
import { spawnTitle } from './subagent-cards'

export interface KnownChild {
  readonly spawner: string
  readonly title: string
  readonly prompt?: string | undefined
  readonly agentType?: string | undefined
  readonly model?: ModelId | undefined
}

export const MAX_KNOWN_CHILDREN = 512

export class KnownChildren {
  private readonly known = new Map<string, KnownChild>()

  public get(childThreadId: string): KnownChild | undefined {
    return this.known.get(childThreadId)
  }

  public remember(childThreadId: string, child: KnownChild): void {
    this.known.delete(childThreadId)
    this.known.set(childThreadId, child)
    if (this.known.size <= MAX_KNOWN_CHILDREN) return
    const oldest = this.known.keys().next().value
    if (oldest !== undefined) this.known.delete(oldest)
  }

  public seed(turns: readonly Turn[]): void {
    for (const item of turns.flatMap((turn) => turn.items)) {
      if (item.type !== 'collabAgentToolCall' || item.tool !== 'spawnAgent') continue
      const child = { spawner: item.senderThreadId, title: spawnTitle(item), prompt: item.prompt ? item.prompt : undefined }
      for (const id of item.receiverThreadIds) if (!this.known.has(id)) this.remember(id, child)
    }
  }
}
