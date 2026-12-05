// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { asideSpent, type AsideAsk, type AsideError, type AsideLookupAnswer, type AsideReply } from '@shared/protocol'
import type { Aside, AsideEntry, AsideState } from './aside-types'
import { CLOSED_ASIDES, askOf, declineWaiting, findAside, inFlight, mergeLoaded, toRecord, upsertLookup } from './aside-model'
import { nextId } from './helpers'
import { bestEffort } from './best-effort'
import type { EventHandlers, StoreGet, StoreSet } from './slices/kit'

const api = window.api

export function patchPanel(set: StoreSet, sid: string, change: (st: AsideState) => Partial<AsideState> | null): void {
  set((s) => {
    const cur = s.asides[sid] ?? CLOSED_ASIDES
    const next = change(cur)
    return next ? { asides: { ...s.asides, [sid]: { ...cur, ...next } } } : s
  })
}

const loading = new Set<string>()

export function loadPanel(set: StoreSet, get: StoreGet, sid: string): void {
  if (get().asides[sid]?.loaded || loading.has(sid)) return
  loading.add(sid)
  void api
    .listAsides(sid)
    .catch((e: unknown) => {
      console.error('[aside] list failed:', e)
      return { records: [], deletedTokens: 0 }
    })
    .then(({ records, deletedTokens }) => {
      loading.delete(sid)
      patchPanel(set, sid, (st) => ({ loaded: true, list: mergeLoaded(records, st.list), deletedTokens }))
    })
}

function patchAside(set: StoreSet, sid: string, asideId: string, change: (a: Aside) => Aside): void {
  patchPanel(set, sid, (st) =>
    st.list.some((a) => a.id === asideId) ? { list: st.list.map((a) => (a.id === asideId ? change(a) : a)) } : null
  )
}

function patchEntries(set: StoreSet, sid: string, owns: (x: AsideEntry) => boolean, change: (x: AsideEntry) => AsideEntry): void {
  patchPanel(set, sid, (st) => {
    const touched = (a: Aside): boolean => a.exchanges.some(owns)
    if (!st.list.some(touched)) return null
    return { list: st.list.map((a) => (touched(a) ? { ...a, exchanges: a.exchanges.map((x) => (owns(x) ? change(x) : x)) } : a)) }
  })
}

const patchAsk = (set: StoreSet, sid: string, askId: string, change: (x: AsideEntry) => AsideEntry): void =>
  patchEntries(set, sid, (x) => x.askId === askId, change)

const waits = (x: AsideEntry, lookupId?: string): boolean =>
  !!x.askId && x.lookups.some((l) => l.state === 'asking' && (lookupId === undefined || l.id === lookupId))

export function saveRecord(get: StoreGet, sid: string, asideId: string): void {
  const aside = findAside(get().asides[sid], asideId)
  if (aside) bestEffort(api.saveAside(sid, toRecord(aside)), 'saveAside')
}

async function request(sid: string, ask: AsideAsk): Promise<AsideReply | AsideError> {
  try {
    return await api.askAside(sid, ask)
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) }
  }
}

function settled(x: AsideEntry, reply: AsideReply | AsideError): AsideEntry {
  const { askId: _a, askedAt: _t, partial: _p, spent: _s, ...kept } = declineWaiting(x)
  if ('error' in reply) {
    console.error('[aside] ask failed:', reply.error)
    return { ...kept, failed: true }
  }
  const lookups = reply.lookups.reduce(upsertLookup, kept.lookups)
  return { ...kept, answer: reply.text, lookups, tokens: reply.tokens || undefined, stopped: reply.stopped }
}

export type AskInput = Pick<AsideEntry, 'question' | 'images' | 'quote' | 'turnsAtAsk'>

export interface AsideCtx {
  set: StoreSet
  get: StoreGet
  sid: string
}

export async function runAsk({ set, get, sid }: AsideCtx, asideId: string, input: AskInput): Promise<void> {
  const askId = nextId()
  const now = Date.now()
  const entry: AsideEntry = { ...input, lookups: [], askId, askedAt: now }
  patchAside(set, sid, asideId, (a) => ({ ...a, lastAskedAt: now, exchanges: [...a.exchanges, entry] }))
  const aside = findAside(get().asides[sid], asideId)
  if (!aside) return
  saveRecord(get, sid, asideId)
  const reply = await request(sid, askOf(aside, aside.exchanges.at(-1)!, askId))
  patchAsk(set, sid, askId, (x) => settled(x, reply))
  saveRecord(get, sid, asideId)
}

export function stopAsk({ set, get, sid }: AsideCtx, asideId: string): void {
  const x = inFlight(findAside(get().asides[sid], asideId))
  if (!x?.askId) return
  patchAsk(set, sid, x.askId, declineWaiting)
  bestEffort(api.stopAside(sid, x.askId), 'stopAside')
}

export function retryAsk(ctx: AsideCtx, asideId: string, turns: number): Promise<void> {
  const failed = findAside(ctx.get().asides[ctx.sid], asideId)?.exchanges.at(-1)
  if (!failed?.failed) return Promise.resolve()
  patchAside(ctx.set, ctx.sid, asideId, (a) => ({ ...a, exchanges: a.exchanges.slice(0, -1) }))
  return runAsk(ctx, asideId, { question: failed.question, images: failed.images, quote: failed.quote, turnsAtAsk: turns })
}

export function deleteAsk(set: StoreSet, sid: string, asideId: string): void {
  patchPanel(set, sid, (st) => {
    const gone = st.list.find((a) => a.id === asideId)
    return { list: st.list.filter((a) => a !== gone), deletedTokens: st.deletedTokens + (gone ? asideSpent(gone) : 0) }
  })
  bestEffort(api.deleteAside(sid, asideId), 'deleteAside')
}

export function answerLookup(set: StoreSet, sid: string, lookupId: string, answer: AsideLookupAnswer): void {
  const state = answer === 'deny' ? 'declined' : 'reading'
  patchEntries(set, sid, (x) => waits(x, lookupId), (x) => ({
    ...x,
    lookups: x.lookups.map((l) => (l.id === lookupId ? { ...l, state } : l))
  }))
  bestEffort(api.answerAsideLookup(sid, lookupId, answer), 'answerAsideLookup')
}

export const declineSession = (set: StoreSet, sid: string): void => patchEntries(set, sid, (x) => waits(x), declineWaiting)

export const asidesEvents: EventHandlers<'aside.delta' | 'aside.lookup' | 'aside.tokens'> = {
  'aside.delta': (set, _get, e) => patchAsk(set, e.sessionId, e.askId, (x) => ({ ...x, partial: (x.partial ?? '') + e.text })),
  'aside.tokens': (set, _get, e) => patchAsk(set, e.sessionId, e.askId, (x) => ({ ...x, spent: e.tokens })),
  'aside.lookup': (set, _get, e) =>
    patchAsk(set, e.sessionId, e.askId, (x) => ({ ...x, lookups: upsertLookup(x.lookups, e.lookup) }))
}
