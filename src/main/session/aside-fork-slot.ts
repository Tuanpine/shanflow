// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AsideAsk, AsideExchange } from '@shared/protocol'
import type { AsideAnswer, AsideFork, AsideForkParams, AsideStream } from '../ports'

export interface AsideUnopened {
  unopened: true
}

export const UNOPENED: AsideUnopened = { unopened: true }

function forkKey(params: AsideForkParams): string {
  return JSON.stringify([params.resume, params.resumeAt, params.model, params.thinking])
}

let uses = 0

export class ForkSlot {
  public stale = false
  public busy = false
  public up = false
  public usedAt = 0
  public expiry: NodeJS.Timeout | undefined
  private asideId: string | undefined
  private answered: AsideExchange[] = []
  private readonly key: string

  public constructor(
    public readonly fork: AsideFork,
    params: AsideForkParams
  ) {
    this.key = forkKey(params)
    fork.ready.then(
      () => void (this.up = true),
      () => undefined
    )
  }

  public get used(): boolean {
    return this.asideId !== undefined
  }

  public spent(params: AsideForkParams): boolean {
    return this.stale || this.fork.closed || this.key !== forkKey(params)
  }

  public canTake(ask: AsideAsk, params: AsideForkParams): boolean {
    if (this.busy || this.spent(params)) return false
    if (!this.used) return true
    return this.asideId === ask.asideId && JSON.stringify(this.answered) === JSON.stringify(ask.history ?? [])
  }

  public async ask(ask: AsideAsk, stream: AsideStream): Promise<AsideAnswer | AsideUnopened | null> {
    this.asideId = ask.asideId
    this.busy = true
    this.usedAt = ++uses
    try {
      return await this.answer(ask, stream)
    } finally {
      this.busy = false
    }
  }

  private async answer(ask: AsideAsk, stream: AsideStream): Promise<AsideAnswer | AsideUnopened | null> {
    const up = await this.fork.ready.then(
      () => true,
      () => false
    )
    if (!up) return UNOPENED
    const answer = await this.fork.ask(ask, stream)
    if (answer) this.answered = [...(ask.history ?? []), { question: ask.question, response: answer.text }]
    return answer
  }
}
