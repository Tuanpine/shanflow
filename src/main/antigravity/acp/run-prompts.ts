// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { logger } from '../../platform/logger'
import type { PushPromptParams } from '../../ports'
import type { AgyTurnEnd } from '../errors'
import { promptBlocks } from './prompt'
import { endOf } from './run-end'
import type { Live } from './run-deps'
import type { ContentBlock, PromptResult } from './wire/types'

export interface PromptHost {
  isEnded(): boolean
  end(end: AgyTurnEnd, result?: PromptResult): void
  endFailed(err: unknown): void
  notice(text: string): void
}

export const IMAGES_LEFT_OUT = 'Antigravity doesn’t take images here, so the attached images weren’t sent.'

const log = logger('antigravity/acp-run')

export class AcpPrompts {
  private outstanding = 0
  private firstResult: PromptResult | undefined
  private carryPending = false

  public constructor(private readonly host: PromptHost) {}

  public expectCarry(): void {
    this.carryPending = true
  }

  public accepted({ session }: Live): void {
    if (!this.carryPending) return
    this.carryPending = false
    session.saveMeta({ pendingCarry: undefined })
  }

  public send(live: Live, blocks: ContentBlock[], steer?: string): void {
    const { session } = live
    this.outstanding++
    void session.conn.request<PromptResult>('session/prompt', { sessionId: session.acpSessionId, prompt: blocks }).then(
      (result) => this.answered(live, result, steer === undefined),
      (err: unknown) => this.rejected(err, steer)
    )
  }

  public steer(live: Live, p: PushPromptParams): void {
    const takesImages = !!live.session.conn.caps.promptCapabilities?.image
    const { blocks, imagesLeftOut } = promptBlocks({ text: p.prompt, images: p.images ?? [], carry: undefined, takesImages })
    if (imagesLeftOut) this.host.notice(IMAGES_LEFT_OUT)
    this.send(live, blocks, p.prompt)
  }

  private answered(live: Live, result: PromptResult, first: boolean): void {
    this.outstanding--
    if (this.host.isEnded()) return
    this.accepted(live)
    if (first) this.firstResult = result
    if (result.stopReason === 'cancelled') return this.host.end({ end: 'interrupted' }, result)
    this.endWhenDrained()
  }

  private rejected(err: unknown, steer: string | undefined): void {
    this.outstanding--
    if (this.host.isEnded()) return
    if (steer === undefined) return this.host.endFailed(err)
    log.warn(`a steer was not taken: ${err instanceof Error ? err.message : String(err)}`)
    this.host.notice(`Antigravity didn’t take your message “${steer}”; send it again.`)
    this.endWhenDrained()
  }

  private endWhenDrained(): void {
    if (this.outstanding > 0 || !this.firstResult) return
    this.host.end(endOf(this.firstResult.stopReason), this.firstResult)
  }
}
