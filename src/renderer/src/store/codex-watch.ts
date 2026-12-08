// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { isMachineRemote } from './remote-status'
import type { State } from './types'

type WatchState = Pick<State, 'activeId' | 'sessions'>

export function watchedCodexThread(s: WatchState): string | undefined {
  if (!isMachineRemote(s, s.activeId)) return undefined
  return s.sessions.find((x) => x.id === s.activeId)?.agentSessionId
}

export function bindCodexWatch(store: { getState(): WatchState; subscribe(fn: (s: WatchState) => void): () => void }): void {
  let watched: string | undefined
  const sync = (s: WatchState): void => {
    const thread = watchedCodexThread(s)
    if (thread === watched) return
    watched = thread
    if (thread !== undefined && s.activeId) void window.api.watchCodexSession(s.activeId)
  }
  sync(store.getState())
  store.subscribe(sync)
}
