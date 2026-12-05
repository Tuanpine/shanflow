// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { sessionRoot, type AgentEvent, type Session } from '@shared/protocol'
import type { ChangesWatchers } from './changes-watcher'

export class ChangesWatchRegistry {
  private readonly watches = new Map<string, { refs: number; cwd: string; release: () => void }>

  constructor(
    private readonly watchers: ChangesWatchers,
    private readonly deps: {
      listSessions(): Session[]
      emit(event: AgentEvent): void
    }
  ) {}

  sessionCwd(sessionId: string): string | null {
    const s = this.deps.listSessions().find((x) => x.id === sessionId)
    return s ? sessionRoot(s) : null
  }

  acquire(sessionId: string): void {
    const existing = this.watches.get(sessionId)
    if (existing) {
      existing.refs++
      return
    }
    const cwd = this.sessionCwd(sessionId)
    if (!cwd) return
    this.watches.set(sessionId, { refs: 1, cwd, release: this.watch(sessionId, cwd) })
  }

  public repoint(): void {
    for (const [sessionId, entry] of this.watches) {
      const cwd = this.sessionCwd(sessionId)
      if (!cwd || cwd === entry.cwd) continue
      entry.release()
      this.watches.set(sessionId, { refs: entry.refs, cwd, release: this.watch(sessionId, cwd) })
    }
  }

  private watch(sessionId: string, cwd: string): () => void {
    return this.watchers.acquire(cwd, () => this.deps.emit({ type: 'changes.dirty', sessionId }))
  }

  release(sessionId: string): void {
    const entry = this.watches.get(sessionId)
    if (!entry) return
    if (--entry.refs > 0) return
    entry.release()
    this.watches.delete(sessionId)
  }

  drop(sessionId: string): void {
    const entry = this.watches.get(sessionId)
    if (!entry) return
    entry.release()
    this.watches.delete(sessionId)
  }

  releaseAll(): void {
    for (const entry of this.watches.values()) entry.release()
    this.watches.clear()
  }
}
