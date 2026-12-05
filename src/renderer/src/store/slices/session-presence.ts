// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AtRiskEntry } from '@shared/protocol'
import type { StoreGet, StoreSet } from './kit'
import { without } from '../session-sweep'

const PRESENCE_GRACE_MS = 5000

export function applyPresenceImpl(
  set: StoreSet,
  get: StoreGet,
  runningAgentSessionIds: string[]
): void {
  const running = new Set(runningAgentSessionIds)
  const now = Date.now()
  const s = get()
  let lit = s.presenceLit
  const nextExternal = new Set<string>()
  for (const sess of s.sessions) {
    const pidAlive = !!sess.agentSessionId && running.has(sess.agentSessionId)
    const wasExternal = s.externalRunning.has(sess.id)
    if (now - (s.localStatusAt[sess.id] ?? 0) < PRESENCE_GRACE_MS) {
      if (pidAlive && wasExternal) nextExternal.add(sess.id)
      continue
    }
    if (pidAlive) nextExternal.add(sess.id)
    if (pidAlive && !wasExternal && s.statuses[sess.id] === 'idle') lit = { ...lit, [sess.id]: true }
    else if (!pidAlive && wasExternal) lit = without(lit, sess.id)
  }
  const externalChanged =
    nextExternal.size !== s.externalRunning.size || [...nextExternal].some((id) => !s.externalRunning.has(id))
  if (!externalChanged && lit === s.presenceLit) return
  set({ externalRunning: nextExternal, presenceLit: lit })
}

export function applyBurnRosterImpl(set: StoreSet, roster: AtRiskEntry[]): void {
  set((s) => (JSON.stringify(s.atRiskRoster) === JSON.stringify(roster) ? s : { atRiskRoster: roster }))
}

export function applyWarmthImpl(
  set: StoreSet,
  get: StoreGet,
  warmSessionIds: string[] | undefined
): void {
  if (!warmSessionIds) return
  const s = get()
  const warm = new Set(warmSessionIds)
  let ever = s.everWarm
  const markEver = (id: string): void => {
    if (ever.has(id)) return
    if (ever === s.everWarm) ever = new Set(s.everWarm)
    ever.add(id)
  }
  let offline = s.offline
  const setOffline = (id: string, v: boolean): void => {
    if ((offline[id] ?? false) === v) return
    if (offline === s.offline) offline = { ...s.offline }
    if (v) offline[id] = true
    else delete offline[id]
  }
  for (const id of warm) {
    markEver(id)
    setOffline(id, false)
  }
  for (const id of ever) if (!warm.has(id)) setOffline(id, true)
  const everChanged = ever !== s.everWarm
  const offlineChanged = offline !== s.offline
  if (!everChanged && !offlineChanged) return
  set((everChanged ? { everWarm: ever } : {}) as never)
  if (offlineChanged) set({ offline })
}
