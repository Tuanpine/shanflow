// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { PushPromptParams, SteerControl, SteerStopVerdict } from '../../ports'
import type { PromptLedger } from '../ledger'
import type { AgyProfile } from './agy-profile'

export class SteerRefusedError extends Error {
  public constructor(reason: string) {
    super(`Antigravity did not take the steer: ${reason}`)
    this.name = 'SteerRefusedError'
  }
}

export interface SteerHost {
  readonly turnId: string
  readonly ledger: PromptLedger
  readonly started: Promise<boolean>
  userStep(text: string): void
  send(p: PushPromptParams): void
}

export class AcpSteering implements SteerControl {
  public readonly lands: AgyProfile['steer']['lands']
  private closed = false

  public constructor(
    lands: AgyProfile['steer']['lands'],
    private readonly host: SteerHost
  ) {
    this.lands = lands
  }

  public close(): void {
    this.closed = true
  }

  public async push(p: PushPromptParams): Promise<void> {
    if (this.closed) throw new SteerRefusedError('the turn is ending')
    if (!(await this.host.started) || this.closed) throw new SteerRefusedError('the turn ended before it started')
    this.host.ledger.mint('steer', this.host.turnId, { clientMsgId: p.clientMsgId, images: p.images })
    this.host.userStep(p.prompt)
    this.host.send(p)
  }

  public recoverOnStop(): Promise<SteerStopVerdict[]> {
    this.closed = true
    return Promise.resolve([])
  }
}
