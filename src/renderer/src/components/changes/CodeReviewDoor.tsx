// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useRef, useState, type RefObject } from 'react'
import type { CodeReviewTarget } from '@shared/protocol'
import { reviewSentence } from '@shared/code-review'
import { useStore } from '../../store'
import { CodeReviewGlyph } from '../icons'
import { useDismiss } from '../lib/overlay/useDismiss'
import { closeToButton, menuItems, roveMenu } from '../lib/menu-nav'
import { trace } from '../lib/trace'
import { CommitPicker } from '../../review/history/CommitPicker'
import { useStoreHistory } from '../review/useHistoryVm'
import { COMMITS, ReviewTargetItems, useReviewTargets } from '../composer/reviewTargets'
import { useReviewRunning } from '../thread/review/code-reviews'
import type { LatestFindings } from '../review/findings/useFindingsView'
import { FindingGlyph } from './FindingCount'
import { openCount } from './findings'

const log = trace('review')

export function CodeReviewDoor({
  sessionId,
  findings,
  listed
}: {
  sessionId: string
  findings: LatestFindings | null
  listed: boolean
}) {
  const busy = useReviewRunning(sessionId)
  const [open, setOpen] = useState(false)
  const btnRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const close = (): void => closeToButton(menuRef.current, btnRef.current, () => setOpen(false))
  useDismiss(open, [btnRef, menuRef], close)
  useEffect(() => {
    if (busy) setOpen(false)
  }, [busy])
  const n = findings ? openCount(findings.items) : 0
  const walking = !busy && n > 0
  const onClick = (): void => {
    if (walking) return void useStore.getState().walkFindings(sessionId, findings!.review)
    setOpen(!open)
  }
  return (
    <>
      {open && <DoorMenu sessionId={sessionId} menuRef={menuRef} close={close} />}
      <button
        ref={btnRef}
        type="button"
        className={`crc-door${busy ? ' busy' : ''}${open ? ' on' : ''}`}
        disabled={busy || (!listed && !walking)}
        aria-haspopup={walking ? undefined : 'menu'}
        aria-expanded={walking ? undefined : open}
        data-tip={walking ? 'Walk the open findings' : undefined}
        onClick={onClick}
      >
        <CodeReviewGlyph />
        {busy ? 'Reviewing…' : 'Code review'}
        {walking && (
          <span className="crc-fnd">
            <FindingGlyph />
            {n}
          </span>
        )}
      </button>
    </>
  )
}

function DoorMenu({
  sessionId,
  menuRef,
  close
}: {
  sessionId: string
  menuRef: RefObject<HTMLDivElement | null>
  close: () => void
}) {
  const files = useStore((s) => s.changes[sessionId]?.files.length ?? 0)
  const [targets] = useReviewTargets(sessionId, true)
  const [commits, setCommits] = useState(false)
  const history = useStoreHistory(sessionId)
  useEffect(() => {
    if (targets) menuRef.current?.querySelector<HTMLElement>('.cr-mi')?.focus()
  }, [targets])
  const pick = (target: CodeReviewTarget): void => {
    log('codeReview.door', { kind: target.kind })
    close()
    void useStore.getState().sendComposed({ sessionId, text: reviewSentence(target) })
  }
  const more = (): void => {
    history.list()
    setCommits(true)
  }
  if (!targets && !commits) return null
  return (
    <div
      ref={menuRef}
      className={`crc-menu${commits ? ' commits' : ''}`}
      role="menu"
      aria-label="Code review"
      onKeyDown={(e) => roveMenu(e, menuItems(menuRef.current!))}
    >
      {commits ? (
        <CommitPicker
          page={history.state ?? { commits: [], more: false, loading: true, loaded: false }}
          empty="No commits yet"
          onMore={history.more}
          onPick={(c) => pick({ kind: 'commit', sha: c.hash.slice(0, 7), title: c.subject })}
        />
      ) : (
        targets && (
          <>
            <div className="cr-mh">Code review</div>
            <ReviewTargetItems targets={targets} files={files} shown={COMMITS} onPick={pick} onMore={more} />
          </>
        )
      )}
    </div>
  )
}
