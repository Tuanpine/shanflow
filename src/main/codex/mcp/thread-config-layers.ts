// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ConfigLayer } from '../server/protocol/v2/ConfigLayer'
import { originOf, type CodexMcpOrigin } from './status-map'

const KEPT_THREADS = 64

export class ThreadConfigLayers {
  private readonly kept = new Map<string, ConfigLayer[]>()

  public keep(threadId: string, layers: ConfigLayer[]): void {
    this.kept.delete(threadId)
    this.kept.set(threadId, layers)
    if (this.kept.size > KEPT_THREADS) this.kept.delete(this.kept.keys().next().value ?? threadId)
  }

  public forget(threadId: string): void {
    this.kept.delete(threadId)
  }

  public originOf(threadId: string | undefined, server: string): CodexMcpOrigin {
    const layers = threadId === undefined ? undefined : this.kept.get(threadId)
    return layers === undefined ? 'unknown' : originOf(layers, server)
  }
}
