// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ReplayedWork } from '@shared/protocol'
import type { FrameMessage } from '../history/transcript-frame'

const CLI_REPLY_MODEL = '<synthetic>'

export const frameAt = (frame: { timestamp?: unknown }): number | undefined => {
  const t = Date.parse(String(frame?.timestamp ?? ''))
  return Number.isFinite(t) ? t : undefined
}

export class TurnWorkTally {
  private lastAt: number | undefined
  private model: string | undefined
  private readonly tokens = new Map<string, number>()

  public constructor(private readonly startAt: number | undefined) {
    this.lastAt = startAt
  }

  public touch(at: number | undefined): void {
    if (at !== undefined && (this.lastAt === undefined || at > this.lastAt)) this.lastAt = at
  }

  public reply(message: FrameMessage | undefined, at: number | undefined): void {
    this.touch(at)
    if (typeof message?.model === 'string' && message.model !== CLI_REPLY_MODEL) this.model = message.model
    if (typeof message?.id === 'string' && message.id) this.count(message.id, message.usage?.output_tokens)
  }

  public count(messageId: string, out: number | undefined): void {
    if (typeof out === 'number') this.tokens.set(messageId, Math.max(out, this.tokens.get(messageId) ?? 0))
  }

  public work(): ReplayedWork | undefined {
    if (this.startAt === undefined || this.lastAt === undefined) return undefined
    let tokens = 0
    for (const n of this.tokens.values()) tokens += n
    if (!tokens) return undefined
    return {
      durationMs: Math.max(0, this.lastAt - this.startAt),
      tokens,
      ...(this.model !== undefined ? { model: this.model } : {})
    }
  }
}
