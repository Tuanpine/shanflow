// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export interface TimerClock {
  now(): number
  after(ms: number, fire: () => void): () => void
}

const MAX_TIMER_MS = 2 ** 31 - 1

export const systemClock: TimerClock = {
  now: () => Date.now(),
  after: (ms, fire) => {
    const timer = setTimeout(fire, Math.min(ms, MAX_TIMER_MS))
    timer.unref()
    return () => clearTimeout(timer)
  }
}
