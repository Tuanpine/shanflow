// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentEvent } from '@shared/protocol'

type Emit = (e: AgentEvent) => void
type AssistantDelta = Extract<AgentEvent, { type: 'assistant.delta' }>
type ThinkingDelta = Extract<AgentEvent, { type: 'thinking.delta' }>
type OutputDelta = Extract<AgentEvent, { type: 'output.delta' }>
type TextDelta = AssistantDelta | ThinkingDelta
type Held = TextDelta | OutputDelta

export const DELTA_COALESCE_MS = 16
export const OUTPUT_COALESCE_MS = 50

export type CoalescedEmit = Emit & { flush(): void }

export function coalesceDeltas(emit: Emit, windowMs = DELTA_COALESCE_MS, outputMs?: number): CoalescedEmit {
  let pending: Held | null = null
  let timer: NodeJS.Timeout | null = null
  const windows = outputMs === undefined ? undefined : new HeldWindows(emit, outputMs)

  const flush = (): void => {
    if (timer) {
      clearTimeout(timer)
      timer = null
    }
    if (!pending) return
    const p = pending
    pending = null
    emit(p)
  }

  const hold = (e: Held, ms: number): void => {
    flush()
    pending = { ...e }
    timer = setTimeout(flush, ms)
    timer.unref?.()
  }

  let prev: AgentEvent | null = null
  const coalesced = (e: AgentEvent): void => {
    const before = prev
    prev = e
    if (windows && isClipped(e)) return windows.hold(e)
    if (windows && e.type === 'output.delta' && e.replace) windows.drop(cardKey(e))
    if (windows && !windows.passes(e)) {
      flush()
      windows.flush()
    }
    const merged = pending && merge(pending, e)
    if (merged) {
      pending = merged
      return
    }
    if (e.type === 'assistant.delta' || continuesThinking(before, e)) return hold(e, windowMs)
    if (outputMs !== undefined && isAppend(e)) return hold(e, outputMs)
    flush()
    emit(e)
  }
  return Object.assign(coalesced, {
    flush: (): void => {
      flush()
      windows?.flush()
    }
  })
}

class HeldWindows {
  private readonly held = new Map<string, { e: OutputDelta; timer: NodeJS.Timeout }>()

  public constructor(
    private readonly emit: Emit,
    private readonly ms: number
  ) {}

  public hold(e: OutputDelta): void {
    const key = cardKey(e)
    const slot = this.held.get(key)
    if (slot) {
      slot.e = e
      return
    }
    const timer = setTimeout(() => this.release(key), this.ms)
    timer.unref?.()
    this.held.set(key, { e, timer })
  }

  public passes(e: AgentEvent): boolean {
    return !this.held.size || isText(e) || (isAppend(e) && !this.held.has(cardKey(e)))
  }

  public flush(): void {
    for (const key of [...this.held.keys()]) this.release(key)
  }

  public drop(key: string): void {
    clearTimeout(this.held.get(key)?.timer)
    this.held.delete(key)
  }

  private release(key: string): void {
    const slot = this.held.get(key)
    if (!slot) return
    clearTimeout(slot.timer)
    this.held.delete(key)
    this.emit(slot.e)
  }
}

function merge(p: Held, e: AgentEvent): Held | null {
  if (p.type === 'output.delta') {
    return isAppend(e) && e.sessionId === p.sessionId && e.actionId === p.actionId ? { ...p, chunk: p.chunk + e.chunk } : null
  }
  return isText(e) && sameRun(p, e) ? { ...p, text: p.text + e.text } : null
}

function continuesThinking(before: AgentEvent | null, e: AgentEvent): e is ThinkingDelta {
  return e.type === 'thinking.delta' && before?.type === 'thinking.delta' && sameRun(before, e)
}

const sameRun = (a: TextDelta, b: TextDelta): boolean =>
  a.type === b.type && a.sessionId === b.sessionId && a.turnId === b.turnId && a.itemId === b.itemId
const isText = (e: AgentEvent): e is TextDelta => e.type === 'assistant.delta' || e.type === 'thinking.delta'
const isAppend = (e: AgentEvent): e is OutputDelta => e.type === 'output.delta' && !e.replace
const isClipped = (e: AgentEvent): e is OutputDelta => e.type === 'output.delta' && e.clipped === true
const cardKey = (e: OutputDelta): string => `${e.sessionId}\n${e.actionId}`
