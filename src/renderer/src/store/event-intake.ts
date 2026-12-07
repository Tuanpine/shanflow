// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentEvent } from '@shared/protocol'

export function eventIntake(apply: (event: AgentEvent) => void): (event: AgentEvent) => void {
  let queued: AgentEvent[] | null = null
  const tick = new MessageChannel()
  tick.port1.onmessage = () => {
    const burst = queued!
    queued = null
    for (const event of burst) apply(event)
  }
  return (event) => {
    if (queued) return void queued.push(event)
    queued = []
    tick.port2.postMessage(null)
    apply(event)
  }
}
