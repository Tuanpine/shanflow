// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { CodexPairing } from '@shared/protocol'
import type { RpcConnection } from './server/rpc'

export const PAIRING_POLL_MS = 3_000

export class PairingPoll {
  private timer: ReturnType<typeof setTimeout> | undefined
  private token = 0

  public constructor(
    private readonly claimed: () => void,
    private readonly pollMs: number = PAIRING_POLL_MS,
    private readonly now: () => number = Date.now
  ) {}

  public start(rpc: Pick<RpcConnection, 'requestRemote'>, pairing: CodexPairing): void {
    this.stop()
    const token = this.token
    const tick = async (): Promise<void> => {
      if (token !== this.token) return
      if (this.now() >= pairing.expiresAt) return this.stop()
      try {
        const { claimed } = await rpc.requestRemote('remoteControl/pairing/status', { pairingCode: pairing.code })
        if (token !== this.token) return
        if (!claimed) return this.schedule(tick)
        this.stop()
        this.claimed()
      } catch {
        if (token === this.token) this.stop()
      }
    }
    this.schedule(tick)
  }

  public stop(): void {
    this.token++
    clearTimeout(this.timer)
    this.timer = undefined
  }

  private schedule(tick: () => Promise<void>): void {
    this.timer = setTimeout(() => void tick(), this.pollMs)
    this.timer.unref?.()
  }
}
