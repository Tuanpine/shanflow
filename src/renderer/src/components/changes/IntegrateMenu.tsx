// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useRef, useState } from 'react'
import type { BranchChanges, SessionWorktree } from '@shared/protocol'
import { useStore } from '../../store'
import { useDismiss } from '../lib/overlay/useDismiss'
import { ladderYield } from '../lib/overlay/useAppPopover'
import { Send } from '../icons'
import { trace } from '../lib/trace'
import { FactDot } from '../lib/FactDot'
import './integrate.css'

const log = trace('changes')

const unresolved = (base: string): BranchChanges => ({
  summary: { files: [], additions: 0, deletions: 0, isGit: false },
  base,
  mergeBase: null
})

export function IntegrateMenu({
  sessionId,
  worktree
}: {
  sessionId: string
  worktree: SessionWorktree
}): React.JSX.Element {
  const openReview = useStore((s) => s.openReview)
  const openReviewScoped = useStore((s) => s.openReviewScoped)
  const [open, setOpen] = useState(false)
  const [facts, setFacts] = useState<BranchChanges | null>(null)
  const wrapRef = useRef<HTMLDivElement>(null)

  const toggle = (): void => {
    if (open) {
      setOpen(false)
      return
    }
    log('integrate.open', { sid: sessionId, base: worktree.base })
    setOpen(true)
    setFacts(null)
    window.api
      .getBranchChanges(sessionId, worktree.base)
      .then(setFacts)
      .catch(() => setFacts(unresolved(worktree.base)))
  }

  useDismiss(open, wrapRef, () => setOpen(false), { yieldWhen: ladderYield })

  const readBranchDiff = (): void => {
    log('integrate.branch-diff', { sid: sessionId, base: worktree.base })
    setOpen(false)
    openReviewScoped(sessionId, worktree.base)
  }
  const commitAndPr = (): void => {
    log('integrate.commit-pr', { sid: sessionId })
    setOpen(false)
    void openReview('commit')
  }

  const n = facts?.summary.files.length ?? 0
  return (
    <div className="int-wrap" ref={wrapRef}>
      <button
        className="btn"
        onClick={toggle}
        aria-haspopup="menu"
        aria-expanded={open}
      >
        Review &amp; integrate
      </button>
      {open && (
        <div className="int-pop" role="menu" aria-label="Review and integrate">
          <div className="ip-facts">
            {facts == null ? (
              '…'
            ) : facts.mergeBase == null ? (
              <>
                vs <b>{worktree.base}</b>
                <FactDot />
                merge-base unresolved
              </>
            ) : (
              <>
                vs <b>{worktree.base}</b>
                <FactDot />
                merge-base <b>{facts.mergeBase.slice(0, 7)}</b>
                <FactDot />
                {n} file{n === 1 ? '' : 's'} +{facts.summary.additions} −{facts.summary.deletions}
              </>
            )}
          </div>
          <button className="m-row" role="menuitem" onClick={readBranchDiff}>
            <span className="nm">Read the branch diff</span>
            <span className="desc">
              Everything this session did since it branched — the same review you already know,
              file by file.
            </span>
          </button>
          <button className="m-row" role="menuitem" onClick={commitAndPr}>
            <span className="nm">Commit &amp; open a PR</span>
            <span className="ip-egress">
              <Send />
              <span>
                Pushes <b>{worktree.branch}</b> → <b>origin</b>
                <FactDot />
                PR vs <b>{worktree.base}</b>
              </span>
            </span>
          </button>
          <div className="m-foot">Review-first: nothing merges until you say so on the PR.</div>
        </div>
      )}
    </div>
  )
}
