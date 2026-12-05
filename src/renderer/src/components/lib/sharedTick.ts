// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
const tickListeners = new Set<() => void>()
let tickTimer: ReturnType<typeof setInterval> | null = null

export function subscribeTick(cb: () => void): () => void {
  tickListeners.add(cb)
  if (!tickTimer) tickTimer = setInterval(() => tickListeners.forEach((l) => l()), 1000)
  return () => {
    tickListeners.delete(cb)
    if (tickListeners.size === 0 && tickTimer) {
      clearInterval(tickTimer)
      tickTimer = null
    }
  }
}
