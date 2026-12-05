// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useStore } from '../../store'
import { asideOpen } from '../../store/aside-selectors'
import { focusComposer } from '../lib/composerRecovery'
import { isComposing } from '../lib/keyboard'
import { trace } from '../lib/trace'

const log = trace('review')

type StoreState = ReturnType<typeof useStore.getState>

export function escHeldElsewhere(s: StoreState): boolean {
  const overlay =
    s.quitSheet ||
    s.mcpOpen ||
    s.glance ||
    s.commandPalette ||
    s.magnify ||
    s.settingsOpen ||
    s.focusedPeerId ||
    s.agentStack.length > 0 ||
    asideOpen(s)
  return (
    !!overlay ||
    !!document.querySelector('.scope.open, .push-wrap.open, .pr-form, .tm-scope-wrap.open, .tm-speed-wrap.open, .dfind')
  )
}

export function escPerPlacement(file: string | null, back: () => void): boolean {
  const s = useStore.getState()
  if (s.reviewFloat) return false
  if (s.reviewFull) {
    log('review.toDock', { via: 'esc' })
    s.placeChanges('dock', s.tmOn ? null : file)
    return true
  }
  if (s.tmOn) {
    log('tm.back', { via: 'esc' })
    back()
    return true
  }
  log('review.focusComposer', { via: 'esc' })
  focusComposer()
  return true
}

function focusInReview(s: StoreState): boolean {
  const a = document.activeElement
  if (a?.closest('.review-view')) return true
  return s.reviewFull && (!a || a === document.body || !!a.closest('.rev-x'))
}

export function reviewEscKey(e: KeyboardEvent, file: string | null): void {
  if (e.key !== 'Escape' || e.defaultPrevented || isComposing(e)) return
  const s = useStore.getState()
  if (escHeldElsewhere(s) || !focusInReview(s)) return
  if (escPerPlacement(file, () => s.closeReview())) e.preventDefault()
}
