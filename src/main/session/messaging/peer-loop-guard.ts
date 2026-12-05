// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { SendCheckIn } from '@shared/protocol'

export const HINT_FROM_HOP = 6
export const CHECK_IN_AT_HOP = 10
export const MAX_SENDS_PER_TARGET_PER_TURN = 5

export class PeerLoopGuard {
  private readonly hops = new Map<string, number>()
  private readonly turnSends = new Map<string, Map<string, number>>()

  public outboundHops(from: string): number {
    return (this.hops.get(from) ?? 0) + 1
  }

  public checkIn(from: string, target: string): SendCheckIn | undefined {
    const hops = this.outboundHops(from)
    if (hops >= CHECK_IN_AT_HOP) return { reason: 'loop', count: hops }
    const sends = (this.turnSends.get(from)?.get(target) ?? 0) + 1
    if (sends > MAX_SENDS_PER_TARGET_PER_TURN && (sends - 1) % MAX_SENDS_PER_TARGET_PER_TURN === 0)
      return { reason: 'burst', count: sends }
    return undefined
  }

  public recordSend(from: string, target: string): void {
    const sends = this.turnSends.get(from) ?? new Map<string, number>()
    sends.set(target, (sends.get(target) ?? 0) + 1)
    this.turnSends.set(from, sends)
  }

  public onSendApproved(from: string): void {
    this.hops.delete(from)
  }

  public onUserPrompt(sessionId: string): void {
    this.hops.delete(sessionId)
    this.turnSends.delete(sessionId)
  }

  public onPeerDelivered(recipient: string, hops: number, steered: boolean): void {
    this.hops.set(recipient, steered ? Math.max(this.hops.get(recipient) ?? 0, hops) : hops)
  }

  public onTurnEnded(sessionId: string): void {
    this.turnSends.delete(sessionId)
  }

  public dropSession(sessionId: string): void {
    this.hops.delete(sessionId)
    this.turnSends.delete(sessionId)
  }
}

export function loopHint(hops: number): string | undefined {
  if (hops < HINT_FROM_HOP) return undefined
  return (
    `(${hops} messages in a row between sessions without a user in between. Tip: related points ` +
    "usually fit in one message, and a reply that only acknowledges isn't needed.)"
  )
}
