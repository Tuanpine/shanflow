// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { CodexRemotePort, ForeignTurn } from '../ports'
import type { AccountGate } from './account'
import type { EngineFeed, ServerAccess } from './m3-seams'
import { CodexRemoteControl, type RemoteIntentStore } from './remote-control'
import { RemoteWatch, type RemoteWatchDeps } from './remote-watch'
import type { CodexServerHandle } from './server/supervisor'
import type { ThreadRouter } from './thread-router'

export interface EngineRemoteParts {
  access: ServerAccess
  account: Pick<AccountGate, 'read' | 'invalidate'>
  store: RemoteIntentStore | undefined
  upkeep: { recycleWhenIdle(): void; cancelRecycle(): void; releaseThread(threadId: string): void }
  loaded: RemoteWatchDeps['loaded']
  router: Pick<ThreadRouter, 'markOwn' | 'markForeign'>
  feeds: { add(feed: EngineFeed): void }
  respawnMs?: number | undefined
}

const memoryStore = (): RemoteIntentStore => {
  let on = false
  return { get: () => on, set: (value) => (on = value) }
}

export class EngineRemote {
  public readonly remote: CodexRemotePort
  private readonly control: CodexRemoteControl
  private readonly watcher: RemoteWatch
  private readonly foreign = new Set<(turn: ForeignTurn) => boolean>()
  private readonly router: EngineRemoteParts['router']

  public constructor(parts: EngineRemoteParts) {
    const { access, upkeep } = parts
    this.router = parts.router
    this.control = new CodexRemoteControl({
      access,
      account: parts.account,
      store: parts.store ?? memoryStore(),
      recycleWhenIdle: () => upkeep.recycleWhenIdle(),
      cancelRecycle: () => upkeep.cancelRecycle(),
      connected: () => this.watcher.connected(),
      respawnMs: parts.respawnMs
    })
    this.watcher = new RemoteWatch({
      held: () => this.control.held(),
      current: () => access.current(),
      loaded: parts.loaded,
      router: parts.router,
      foreignTurn: (threadId, turnId) => this.foreignTurn(threadId, turnId),
      release: (threadId) => upkeep.releaseThread(threadId)
    })
    parts.feeds.add(this.control)
    const { control, watcher } = this
    this.remote = {
      status: () => control.status(),
      setWanted: (on) => control.setWanted(on),
      pairing: () => control.pairing(),
      endPairing: () => control.endPairing(),
      revoke: (deviceId) => control.revoke(deviceId),
      watch: (threadId) => watcher.watch(threadId),
      onStatus: (listener) => control.onStatus(listener)
    }
  }

  public wanted(): boolean { return this.control.isWanted() }
  public held(): boolean { return this.control.held() }
  public keeps(threadId: string): boolean { return this.watcher.keeps(threadId) }
  public serverReady(handle: CodexServerHandle): void { this.control.serverReady(handle) }
  public boot(): void { this.control.boot() }
  public dispose(): void { this.control.dispose() }

  public onForeignTurn(listener: (turn: ForeignTurn) => boolean): () => void {
    this.foreign.add(listener)
    return () => this.foreign.delete(listener)
  }

  public foreignTurn(threadId: string, turnId: string): boolean {
    for (const listener of [...this.foreign]) {
      if (!listener({ threadId, turnId })) continue
      this.router.markForeign(threadId)
      return true
    }
    return false
  }
}
