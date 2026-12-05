// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { deriveTurnTiming, formatTurnTiming, type TurnTags } from '../../stats/turn-timing'
import { recordTurnTiming } from './turn-records'
import { logger } from '../../platform/logger'

const tlog = logger('agent/turn')

export class TurnTiming {
  private readonly send = Date.now()
  private spawn = 0
  private init = 0
  private first = 0
  private logged = false

  public constructor(private readonly sessionId: string) {}

  public markSpawn(): void {
    this.spawn = Date.now()
  }

  public markInit(): void {
    if (!this.init) this.init = Date.now()
  }

  public markFirst(): void {
    if (!this.first) this.first = Date.now()
  }

  public sawInit(): boolean {
    return this.init !== 0
  }

  public log(tags: Omit<TurnTags, 'sessionId'>): void {
    if (this.logged) return
    this.logged = true
    const timing = deriveTurnTiming({
      send: this.send,
      spawn: this.spawn,
      init: this.init || undefined,
      first: this.first || undefined,
      done: Date.now()
    })
    const full: TurnTags = { sessionId: this.sessionId, ...tags }
    tlog.info(formatTurnTiming(timing, full))
    recordTurnTiming(timing, full)
  }
}
