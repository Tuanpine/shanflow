// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { TimelinePoint, TimelinePointDiff, TimelinePush } from '@shared/protocol'
import { filterPoints, type TimelineScope } from '../../review/tm/timelineScope'
import {
  initialTransport,
  transportReducer,
  type TransportAction,
  type TransportState
} from '../../review/tm/transport'
import { trace } from '../../components/lib/trace'
import type { Slice, StoreGet, StoreSet } from './kit'

const api = window.api
const log = trace('tm')

export interface TimeMachineSlice {
  tmOn: boolean
  tmPoints: TimelinePoint[]
  tmScope: TimelineScope
  tmTransport: TransportState
  tmDiffs: Record<string, TimelinePointDiff>
  tmSeekUuid: string | null
  tmSeekPath: string | null
  tmFile: { pointId: string; path: string } | null

  enterTm(): void
  leaveTm(): void
  tmDispatch(action: TransportAction): void
  setTmScope(scope: TimelineScope): void
  openTmPoint(index: number): void
  openTmFile(path: string): void
  openTmPointForTurn(checkpointUuid: string, path?: string): void
  loadTmPointDiff(pointId: string): void
  requestTmGloss(pointId: string): void
}

let offTimeline: (() => void) | null = null
const glossRequested = new Set<string>()

function tmFilteredCount(get: StoreGet): number {
  const s = get()
  return filterPoints(s.tmPoints, s.tmScope).length
}

function applyPush(set: StoreSet, get: StoreGet, boundId: string, push: TimelinePush): void {
  if (push.sessionId !== boundId) return
  if (push.kind === 'snapshot') set({ tmPoints: push.points })
  else if (push.kind === 'append') set((s) => ({ tmPoints: [...s.tmPoints, push.point] }))
  else {
    if (push.gloss.state === 'failed') glossRequested.delete(push.pointId)
    set((s) => ({
      tmPoints: s.tmPoints.map((p) => (p.pointId === push.pointId ? { ...p, gloss: push.gloss } : p))
    }))
    return
  }
  get().tmDispatch({ type: 'countChanged' })
  resolveSeek(set, get)
}

function resolveSeek(set: StoreSet, get: StoreGet): void {
  const s = get()
  if (!s.tmSeekUuid || !s.tmOn) return
  const idx = filterPoints(s.tmPoints, s.tmScope).findIndex(
    (p) => p.checkpointUuid === s.tmSeekUuid
  )
  if (idx < 0) return
  set({ tmSeekUuid: null, tmSeekPath: null })
  get().openTmPoint(idx)
  const point = filterPoints(s.tmPoints, s.tmScope)[idx]
  const path = s.tmSeekPath
  if (path && point?.files.some((f) => f.path === path)) get().openTmFile(path)
  else if (s.placements.changes === 'full' || point?.files.length === 1) void get().openReview()
}

function selectedPoint(s: ReturnType<StoreGet>): TimelinePoint | undefined {
  return filterPoints(s.tmPoints, s.tmScope)[s.tmTransport.sel]
}

function enterTmImpl(set: StoreSet, get: StoreGet): void {
  const id = get().activeId
  if (!id) return
  if (get().tmOn) get().leaveTm()
  get().leaveGitHistory()
  log('enter', { sessionId: id })
  get().closeReview()
  glossRequested.clear()
  set({
    tmOn: true,
    tmPoints: [],
    tmScope: { kind: 'session', sessionId: id, name: 'This session' },
    tmTransport: initialTransport(0),
    tmDiffs: {},
    tmSeekUuid: null,
    tmFile: null
  })
  offTimeline = api.onTimeline((push) => applyPush(set, get, id, push))
  void api.enterTimeMachine(id)
}

function leaveTmImpl(set: StoreSet, get: StoreGet): void {
  if (!get().tmOn) return
  log('leave', {})
  offTimeline?.()
  offTimeline = null
  glossRequested.clear()
  const id = get().activeId
  if (id) void api.leaveTimeMachine(id)
  set({
    tmOn: false,
    tmPoints: [],
    tmTransport: initialTransport(0),
    tmDiffs: {},
    tmSeekUuid: null,
    tmFile: null
  })
}

export const createTimeMachineSlice: Slice<TimeMachineSlice> = (set, get) => ({
  tmOn: false,
  tmPoints: [],
  tmScope: { kind: 'project' },
  tmTransport: initialTransport(0),
  tmDiffs: {},
  tmSeekUuid: null,
  tmSeekPath: null,
  tmFile: null,

  enterTm: () => enterTmImpl(set, get),

  leaveTm: () => leaveTmImpl(set, get),

  tmDispatch: (action) =>
    set((s) => ({
      tmTransport: transportReducer(s.tmTransport, action, tmFilteredCount(get))
    })),

  setTmScope: (tmScope) => {
    log('scope.filter', { kind: tmScope.kind })
    set({ tmScope })
    get().tmDispatch({ type: 'countChanged' })
  },

  openTmPoint: (index) => {
    log('point.open', { index })
    get().tmDispatch({ type: 'select', index, user: true })
  },

  openTmFile: (path) => {
    const s = get()
    const point = selectedPoint(s)
    if (!point) return
    log('point.file', { index: s.tmTransport.sel })
    set({ tmFile: { pointId: point.pointId, path } })
    if (!s.reviewFull && !s.reviewDocked) void s.openReview()
  },

  openTmPointForTurn: (uuid, path) => {
    const id = get().activeId
    if (!id) return
    log('turn.seek', { sessionId: id })
    if (!get().reviewFloat) {
      get().setPanelFacet('changes')
      if (get().dockCollapsed) get().toggleDockCollapsed()
    }
    if (!get().tmOn) get().enterTm()
    else if (get().tmScope.kind !== 'session')
      get().setTmScope({ kind: 'session', sessionId: id, name: 'This session' })
    set({ tmSeekUuid: uuid, tmSeekPath: path ?? null })
    resolveSeek(set, get)
  },

  loadTmPointDiff: (pointId) => {
    if (get().tmDiffs[pointId]) return
    log('point.fetch', { pointId })
    api
      .readTimelinePointDiff(get().activeId ?? '', pointId)
      .then((d) => set((s) => ({ tmDiffs: { ...s.tmDiffs, [pointId]: d } })))
      .catch(() => set((s) => ({ tmDiffs: { ...s.tmDiffs, [pointId]: { pointId, files: [] } } })))
  },

  requestTmGloss: (pointId) => {
    const id = get().activeId
    if (!id || glossRequested.has(pointId)) return
    glossRequested.add(pointId)
    log('gloss.fetch', { pointId })
    void api.requestPointGloss(id, pointId)
  }
})
