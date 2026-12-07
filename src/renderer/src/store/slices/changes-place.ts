// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { InAppPlacement } from '@shared/protocol'
import type { ReviewOpenIntent, State } from '../types'
import { isDockShownView, panelOpen, reviewDockShown } from '../dock-visibility'
import { filesGiveWay } from './files-place'
import { registerToolSlot } from '../tool-slot'
import { trace } from '../../components/lib/trace'
import type { Slice, StoreGet, StoreSet } from './kit'

const log = trace('store')

export function changesShownAt(s: State): InAppPlacement | null {
  if (s.reviewFull) return 'full'
  if (s.reviewFloat) return 'float'
  if (reviewDockShown(s)) return 'dock'
  if (s.panelFacet === 'changes' && panelOpen(s) && isDockShownView(s.view)) return 'dock'
  return null
}

export interface ChangesPlaceSlice {
  pendingReviewOpen: ReviewOpenIntent | null
  reviewFull: boolean
  reviewFloat: boolean
  reviewDocked: boolean

  openReview(intent?: ReviewOpenIntent): Promise<void>
  closeReview(): void
  showChanges(placement?: InAppPlacement): void
  placeChanges(placement: InAppPlacement, file: string | null): void
  hideChanges(): void
  toggleChanges(): void
}

function takeSlot(s: State, at: InAppPlacement): Partial<State> {
  if (at === 'dock') {
    if (s.dockCollapsed) s.toggleDockCollapsed()
    return { panelFacet: 'changes', ...filesGiveWay(s) }
  }
  if (at === 'float' && panelOpen(s)) s.toggleDockCollapsed()
  return { ...(at === 'full' ? { panelFacet: 'changes' as const } : {}), ...filesGiveWay(s) }
}

function sessionView(s: State): { view?: 'session' } {
  return s.activeId != null && !isDockShownView(s.view) ? { view: 'session' } : {}
}

function openAt(set: StoreSet, get: StoreGet, at: InAppPlacement, intent?: ReviewOpenIntent): Promise<void> {
  const s = get()
  const id = s.activeId
  log('openReview', { at, intent: intent ? (intent === 'commit' ? 'commit' : 'file') : null })
  s.showSide()
  s.rememberPlacement('changes', at)
  const inPlace = intent === 'commit'
  set({
    reviewDocked: at !== 'full' && !inPlace,
    reviewFull: at === 'full',
    reviewFloat: at === 'float',
    changesScope: null,
    pendingReviewOpen: inPlace ? null : (intent ?? null),
    ...takeSlot(s, at),
    ...sessionView(s)
  })
  if (inPlace && at === 'dock') get().revealFacet('changes')
  if (inPlace && id) {
    s.claimReviewVcs(id)
    s.snapshotCommitBaseline(id)
    s.setReviewCommitOpen(true)
  }
  return id ? get().loadChanges(id) : Promise.resolve()
}

function showAt(set: StoreSet, get: StoreGet, at: InAppPlacement): void {
  const s = get()
  log('showChanges', { at })
  s.showSide()
  s.rememberPlacement('changes', at)
  set({ reviewDocked: false, reviewFull: at === 'full', reviewFloat: at === 'float', ...takeSlot(s, at), ...sessionView(s) })
  if (at === 'dock') get().revealFacet('changes')
}

export const createChangesPlaceSlice: Slice<ChangesPlaceSlice> = (set, get) => ({
  pendingReviewOpen: null,
  reviewFull: false,
  reviewFloat: false,
  reviewDocked: false,

  openReview: (intent) => {
    const s = get()
    return openAt(set, get, s.reviewFull ? 'full' : s.reviewFloat ? 'float' : s.placements.changes, intent)
  },

  closeReview: () => {
    const s = get()
    if (s.reviewDocked) set({ reviewDocked: false, pendingReviewOpen: null })
    else if (s.reviewFull) set({ reviewFull: false, pendingReviewOpen: null, dockCollapsed: false })
  },

  showChanges: (placement) => showAt(set, get, placement ?? changesShownAt(get()) ?? get().placements.changes),

  placeChanges: (placement, file) => {
    const s = get()
    log('placeChanges', { from: changesShownAt(s), to: placement })
    s.rememberPlacement('changes', placement)
    if (s.reviewFull || s.reviewDocked) void openAt(set, get, placement, file ? { file } : undefined)
    else showAt(set, get, placement)
  },

  hideChanges: () => {
    const s = get()
    log('hideChanges', { at: changesShownAt(s) })
    if (s.panelFacet === 'changes' && panelOpen(s)) s.toggleDockCollapsed()
    set({ reviewDocked: false, reviewFull: false, reviewFloat: false, pendingReviewOpen: null, gitHistory: null })
    s.claimReviewVcs(null)
  },

  toggleChanges: () => {
    const s = get()
    const at = changesShownAt(s)
    if (s.sideHidden && at !== 'full') {
      s.showSide()
      if (at) return
    }
    if (at) s.hideChanges()
    else s.summonTool('changes')
  }
})

registerToolSlot('changes', {
  show: (s, p) => s.showChanges(p),
  hide: (s) => s.hideChanges()
})
