// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ThreadItem } from './server/protocol/v2/ThreadItem'

export type TurnFate = 'ended' | 'compact' | 'live'

export class LiveTurn {
  private firstItem: ThreadItem['type'] | undefined
  private prompted = false
  public tagged = false

  public constructor(public readonly id: string, items: ThreadItem[]) {
    for (const item of items) this.see(item)
  }

  public see(item: ThreadItem): void {
    this.firstItem ??= item.type
    if (item.type === 'userMessage') this.prompted = true
  }

  public get compact(): boolean {
    return this.tagged || (this.firstItem === 'contextCompaction' && !this.prompted)
  }

  public static fate(live: LiveTurn | undefined, turnId: string): TurnFate {
    if (live?.id !== turnId) return 'ended'
    return live.compact ? 'compact' : 'live'
  }
}
