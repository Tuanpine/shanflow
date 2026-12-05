// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentEvent } from '@shared/protocol'
import type { CommandOutputSink } from './m3-seams'

export const LIVE_OUTPUT_CAP = 65_536

interface LiveText {
  text: string
  clipped: boolean
}

export class CommandOutputs implements CommandOutputSink {
  private readonly live = new Map<string, LiveText>()

  public constructor(
    private readonly sessionId: string,
    private readonly now: () => number = () => Date.now()
  ) {}

  public delta(itemId: string, delta: string): AgentEvent[] {
    if (!delta) return []
    const prior = this.live.get(itemId)
    const text = (prior?.text ?? '') + delta
    if (!prior?.clipped && text.length <= LIVE_OUTPUT_CAP) {
      this.live.set(itemId, { text, clipped: false })
      return [{ type: 'output.delta', sessionId: this.sessionId, actionId: itemId, chunk: delta }]
    }
    const chunk = newest(text, LIVE_OUTPUT_CAP)
    this.live.set(itemId, { text: chunk, clipped: true })
    return [{ type: 'output.delta', sessionId: this.sessionId, actionId: itemId, chunk, replace: true, clipped: true }]
  }

  public clock(itemId: string, startedAtMs: number, parentId?: string): AgentEvent[] {
    const elapsedS = Math.max(0, (this.now() - startedAtMs) / 1000)
    return [{ type: 'action.progress', sessionId: this.sessionId, actionId: itemId, elapsedS, ...(parentId !== undefined ? { parentId } : {}) }]
  }

  public settled(itemId: string): void {
    this.live.delete(itemId)
  }
}

export function newest(text: string, room: number): string {
  const start = Math.max(0, text.length - room)
  return text.slice(isLowSurrogate(text.charCodeAt(start)) ? start + 1 : start)
}

const isLowSurrogate = (code: number): boolean => code >= 0xdc00 && code <= 0xdfff
