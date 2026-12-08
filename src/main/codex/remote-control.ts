// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { CodexPairingResult, RemoteDevice, RemoteSyncReason, RemoteSyncStatus } from '@shared/protocol'
import { logger } from '../platform/logger'
import type { AccountGate } from './account'
import type { EngineFeed, ServerAccess } from './m3-seams'
import { PairingPoll } from './remote-pairing'
import { failureCode, failureReason, REMOTE_OFF, remoteError, remoteState, serverStatus, toDevice } from './remote-status'
import type { ServerNotification } from './server/protocol/ServerNotification'
import type { RemoteControlStatusResponse, RemoteMethod } from './server/remote-wire'
import { RpcError, SERVER_GONE } from './server/rpc'
import type { CodexServerHandle } from './server/supervisor'

export interface RemoteIntentStore {
  get(): boolean
  set(on: boolean): void
}

export interface RemoteControlDeps {
  access: ServerAccess
  account: Pick<AccountGate, 'read' | 'invalidate'>
  store: RemoteIntentStore
  recycleWhenIdle(): void
  cancelRecycle(): void
  connected?(handle: CodexServerHandle): void
  respawnMs?: number | undefined
  pollMs?: number | undefined
}

export const RESPAWN_MS = 2_000
const DEVICE_PAGE = 20
const HOLDING = new Set<RemoteSyncStatus['state']>(['connecting', 'reconnecting', 'connected'])

const log = logger('codex/remote')

export class CodexRemoteControl implements EngineFeed {
  private wanted: boolean
  private current: RemoteSyncStatus
  private enabledGeneration: number | undefined
  private connectedGeneration: number | undefined
  private environmentId: string | undefined
  private devices: RemoteDevice[] = []
  private chain: Promise<unknown> = Promise.resolve()
  private respawn: ReturnType<typeof setTimeout> | undefined
  private disposed = false
  private readonly listeners = new Set<(status: RemoteSyncStatus) => void>()
  private readonly poll: PairingPoll

  public constructor(private readonly deps: RemoteControlDeps) {
    this.wanted = deps.store.get()
    this.current = this.wanted ? remoteState('connecting') : REMOTE_OFF
    this.poll = new PairingPoll(() => void this.claimed(), deps.pollMs)
  }

  public status(): RemoteSyncStatus { return this.current }
  public isWanted(): boolean { return this.wanted }

  public onStatus(listener: (status: RemoteSyncStatus) => void): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  public held(): boolean {
    return this.wanted && this.deps.access.current()?.experimental === true && HOLDING.has(this.current.state)
  }

  public boot(): void {
    if (this.wanted) this.spawn()
  }

  public dispose(): void {
    this.disposed = true
    this.poll.stop()
    clearTimeout(this.respawn)
  }

  public setWanted(on: boolean): Promise<RemoteSyncStatus> {
    return this.enqueue(() => (on ? this.turnOn() : this.turnOff()))
  }

  public serverReady(handle: CodexServerHandle): void {
    if (!this.wanted) return
    if (!handle.experimental) return this.current.state === 'error' ? undefined : this.deps.recycleWhenIdle()
    if (handle.generation === this.enabledGeneration) return
    this.enabledGeneration = handle.generation
    void this.enqueue(() => this.enable(handle))
  }

  public observe(n: ServerNotification, generation: number): void {
    const handle = this.deps.access.current()
    if (!this.wanted || handle?.generation !== generation) return
    if (n.method === 'remoteControl/status/changed' && generation === this.enabledGeneration) this.observed(n.params, handle)
    else if (n.method === 'account/updated' && this.current.reason === 'chatgpt-sign-in' && handle.experimental) {
      this.deps.account.invalidate()
      this.enabledGeneration = handle.generation
      void this.enqueue(() => this.enable(handle))
    }
  }

  public serverExited(_generation: number): void {
    this.poll.stop()
    this.environmentId = undefined
    this.enabledGeneration = undefined
    if (!this.wanted || this.disposed || this.current.state === 'error') return
    this.set(remoteState(this.current.state === 'connecting' ? 'connecting' : 'reconnecting'))
    clearTimeout(this.respawn)
    this.respawn = setTimeout(() => this.spawn(), this.deps.respawnMs ?? RESPAWN_MS)
    this.respawn.unref?.()
  }

  public pairing(): Promise<CodexPairingResult> {
    return this.enqueue(() => this.startPairing())
  }

  public endPairing(): void {
    this.poll.stop()
  }

  public revoke(deviceId: string): Promise<RemoteSyncStatus> {
    return this.enqueue(async () => {
      const handle = this.deps.access.current()
      const environmentId = this.environmentId
      if (!handle || environmentId === undefined || this.current.state !== 'connected') return this.current
      await this.call('remoteControl/client/revoke', () =>
        handle.rpc.requestRemote('remoteControl/client/revoke', { environmentId, clientId: deviceId })
      )
      await this.refreshDevices(handle)
      return this.current
    })
  }

  private async turnOn(): Promise<RemoteSyncStatus> {
    if (this.wanted && this.current.state !== 'error') return this.current
    this.wanted = true
    this.deps.store.set(true)
    this.enabledGeneration = undefined
    this.set(remoteState('connecting'))
    const handle = this.deps.access.current()
    if (!handle) this.spawn()
    else if (!handle.experimental) this.deps.recycleWhenIdle()
    else {
      this.deps.cancelRecycle()
      this.enabledGeneration = handle.generation
      await this.enable(handle)
    }
    return this.current
  }

  private async turnOff(): Promise<RemoteSyncStatus> {
    this.wanted = false
    this.deps.store.set(false)
    this.deps.cancelRecycle()
    this.poll.stop()
    clearTimeout(this.respawn)
    const handle = this.deps.access.current()
    const enabled = handle?.experimental === true && handle.generation === this.enabledGeneration
    this.enabledGeneration = undefined
    this.environmentId = undefined
    this.devices = []
    this.set(REMOTE_OFF)
    if (!enabled) return this.current
    try {
      await handle.rpc.requestRemote('remoteControl/disable', { ephemeral: true })
    } catch (err) {
      logFailure('remoteControl/disable', err)
      if (!(err instanceof RpcError && err.code === SERVER_GONE) && !this.wanted) this.deps.recycleWhenIdle()
    }
    return this.current
  }

  private async enable(handle: CodexServerHandle): Promise<RemoteSyncStatus> {
    if (!this.live(handle)) return this.current
    const account = await this.deps.account.read(handle.rpc, handle.generation).catch(() => undefined)
    if (!this.live(handle)) return this.current
    if (account?.kind === 'signed-in' && account.account !== 'chatgpt') return this.fail('chatgpt-sign-in')
    const reply = await this.call('remoteControl/enable', () => handle.rpc.requestRemote('remoteControl/enable', { ephemeral: true }), (err) => {
      const reason = failureReason(err)
      if (reason !== undefined && this.live(handle)) this.fail(reason)
    })
    if (reply && this.live(handle)) this.observed(reply, handle)
    return this.current
  }

  private observed(reply: RemoteControlStatusResponse, handle: CodexServerHandle): void {
    if (reply.status !== 'connected') {
      this.set(serverStatus(reply.status, this.connectedGeneration === handle.generation, this.devices))
      return
    }
    const fresh = this.connectedGeneration !== handle.generation
    this.connectedGeneration = handle.generation
    this.environmentId = reply.environmentId ?? undefined
    this.set(serverStatus('connected', true, this.devices))
    void this.enqueue(() => this.refreshDevices(handle))
    if (fresh) this.deps.connected?.(handle)
  }

  private async refreshDevices(handle: CodexServerHandle): Promise<void> {
    const environmentId = this.environmentId
    if (environmentId === undefined) return
    const page = await this.call('remoteControl/client/list', () =>
      handle.rpc.requestRemote('remoteControl/client/list', { environmentId, limit: DEVICE_PAGE })
    )
    if (!page || !this.live(handle)) return
    this.devices = page.data.map(toDevice)
    if (this.current.state === 'connected') this.set(remoteState('connected', { devices: this.devices }))
  }

  private async startPairing(): Promise<CodexPairingResult> {
    const handle = this.deps.access.current()
    if (!handle || this.current.state !== 'connected') return { status: this.current }
    try {
      const started = await handle.rpc.requestRemote('remoteControl/pairing/start', { manualCode: false })
      if (!this.live(handle) || this.current.state !== 'connected') return { status: this.current }
      const pairing = { code: started.pairingCode, expiresAt: started.expiresAt * 1000 }
      this.poll.start(handle.rpc, pairing)
      return { pairing }
    } catch (err) {
      logFailure('remoteControl/pairing/start', err)
      return { status: this.current }
    }
  }

  private async claimed(): Promise<void> {
    const handle = this.deps.access.current()
    if (handle && this.live(handle)) await this.enqueue(() => this.refreshDevices(handle))
  }

  private async call<T>(method: RemoteMethod, request: () => Promise<T>, failed?: (err: unknown) => void): Promise<T | undefined> {
    try {
      return await request()
    } catch (err) {
      logFailure(method, err)
      failed?.(err)
      return undefined
    }
  }

  private spawn(): void {
    this.deps.access.ensure().catch(() => {
      if (this.wanted && !this.disposed) this.fail('codex-unavailable')
    })
  }

  private live(handle: CodexServerHandle): boolean {
    return this.wanted && !this.disposed && this.deps.access.current()?.generation === handle.generation
  }

  private fail(reason: RemoteSyncReason): RemoteSyncStatus {
    this.poll.stop()
    this.set(remoteError(reason))
    return this.current
  }

  private set(status: RemoteSyncStatus): void {
    this.current = status
    for (const listener of [...this.listeners]) listener(status)
  }

  private enqueue<T>(op: () => Promise<T>): Promise<T> {
    const next = this.chain.then(op, op)
    this.chain = next.catch(() => undefined)
    return next
  }
}

function logFailure(method: RemoteMethod, err: unknown): void {
  log.warn(`${method} failed (${failureCode(err)})`)
}
