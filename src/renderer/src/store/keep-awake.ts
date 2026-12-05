// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { sessionStatus } from './session-status'
import type { State } from './types'

type AwakeState = Pick<State, 'keepAwake' | 'statuses' | 'presenceLit' | 'runMeta' | 'runPhase' | 'tasks'>

export function keepAwakeWanted(s: AwakeState): boolean {
  return Object.keys(s.keepAwake).some(
    (sid) =>
      sessionStatus(s, sid) === 'running' ||
      Object.values(s.tasks[sid] ?? {}).some((t) => t.isBackgrounded && t.status === 'running')
  )
}

export function bindKeepAwake(store: {
  getState(): AwakeState
  subscribe(fn: (s: AwakeState) => void): () => void
}): void {
  let held = false
  store.subscribe((s) => {
    const on = keepAwakeWanted(s)
    if (on === held) return
    held = on
    void window.api.setKeepAwake(on)
  })
}
