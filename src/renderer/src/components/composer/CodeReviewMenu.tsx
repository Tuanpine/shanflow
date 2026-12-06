// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useState, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import type { CodeReviewTarget } from '@shared/protocol'
import { reviewSentence } from '@shared/code-review'
import { useStore } from '../../store'
import { useDropdown } from './useDropdown'
import { usePillMenu } from './usePillMenu'
import { COMMITS, ReviewTargetItems, useReviewTargets } from './reviewTargets'

const MORE = 10

export function CodeReviewMenu({
  open,
  anchor,
  close
}: {
  open: boolean
  anchor: RefObject<HTMLButtonElement | null>
  close: () => void
}) {
  const sessionId = useStore((s) => s.activeId)
  const files = useStore((s) => (sessionId ? (s.changes[sessionId]?.files.length ?? 0) : 0))
  const [targets, setTargets] = useReviewTargets(sessionId, open)
  const [shown, setShown] = useState(COMMITS)
  useEffect(() => setShown(COMMITS), [open, sessionId])
  const { style } = useDropdown(open, 300, anchor)
  const { menuRef, onKeyDown } = usePillMenu(open && !!style && !!targets, close, true)
  if (!open || !style || !targets || !sessionId) return null

  const pick = (target: CodeReviewTarget): void => {
    close()
    void useStore.getState().sendComposed({ sessionId, text: reviewSentence(target) })
  }
  const more = (): void => {
    const want = shown + MORE
    setShown(want)
    if (want > targets.commits.length && targets.more)
      void window.api
        .gitLog(sessionId, targets.commits.length)
        .then((page) => setTargets((t) => t && { ...t, commits: [...t.commits, ...page.commits], more: page.more }))
  }
  return createPortal(
    <div
      ref={menuRef}
      className="pill-dropdown model-dropdown cr-menu"
      role="menu"
      aria-label="Code review"
      style={style}
      onKeyDown={onKeyDown}
    >
      <ReviewTargetItems targets={targets} files={files} shown={shown} onPick={pick} onMore={more} />
    </div>,
    document.body
  )
}
