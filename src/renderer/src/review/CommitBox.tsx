// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useRef, type KeyboardEvent } from 'react'
import type { UnpushedCommit } from '@shared/protocol'
import { commitActionReasons, type CommitReceipt } from '../components/review/reviewLogic'
import { PushControl } from './PushControl'
import type { PushFlow } from '../components/changes/push/usePushFlow'
import { isCmdOrCtrl, isComposing } from '../components/lib/keyboard'
import { trace } from '../components/lib/trace'
import { FactDot } from '../components/lib/FactDot'
import { keyTip } from '../components/lib/chords'

const log = trace('vcs')

const SUBJECT_GUIDELINE = 50

const GenerateGlyph = (): React.JSX.Element => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.4} strokeLinejoin="round" strokeLinecap="round">
    <path fill="currentColor" stroke="none" d="M4 0.6L5.05 3.35L7.8 4.4L5.05 5.45L4 8.2L2.95 5.45L0.2 4.4L2.95 3.35Z" />
    <path d="M11.2 5.9l2.5 2.5L6.6 14l-3 .5.5-3z" />
    <path d="M10.4 7.1l2.5 2.5" />
  </svg>
)
const Caution = (): React.JSX.Element => (
  <svg fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 16 16">
    <path d="M8 5.5v3.5M8 11.2v.1M2.8 13h10.4a1 1 0 0 0 .87-1.5L8.87 2.5a1 1 0 0 0-1.74 0L1.93 11.5A1 1 0 0 0 2.8 13z" />
  </svg>
)

export function CommitBox({
  active = false,
  lastCommit,
  includedCount,
  hasRemote,
  gh,
  branch,
  unpushed,
  unpushedCount,
  turnRunning,
  message,
  setMessage,
  onDraft,
  onCommit,
  onOpenPr,
  draftBusy,
  commitBusy,
  prBusy,
  buildNote,
  pushOpen,
  setPushOpen,
  push
}: {
  active?: boolean
  lastCommit: CommitReceipt | null
  includedCount: number
  hasRemote: boolean
  gh: boolean
  branch: string | null
  unpushed: UnpushedCommit[]
  unpushedCount: number
  turnRunning: boolean
  message: string
  setMessage: (v: string) => void
  onDraft: () => void
  onCommit: (thenPush: boolean) => void
  onOpenPr: () => void
  draftBusy: boolean
  commitBusy: boolean
  prBusy: boolean
  buildNote?: { kept: string; leftOut: string } | null
  pushOpen: boolean
  setPushOpen: (open: boolean) => void
  push: PushFlow
}): React.JSX.Element {
  const reasons = commitActionReasons({
    turnRunning,
    noneSelected: includedCount === 0,
    emptyMessage: message.trim().length === 0,
    hasRemote,
    gh,
    branch,
    unpushedCount
  })
  const commitDisabled = reasons.commit != null || commitBusy
  const draftDisabled = draftBusy || includedCount === 0 || turnRunning
  const prDisabled = reasons.pr != null || prBusy
  const firstLineLen = message.split('\n')[0]!.length

  const onMsgKey = (e: KeyboardEvent<HTMLTextAreaElement>): void => {
    if (isComposing(e) || !isCmdOrCtrl(e) || e.key !== 'Enter') return
    e.preventDefault()
    if (commitDisabled) return
    log('commit', { files: includedCount, via: 'chord' })
    onCommit(false)
  }

  const shipping = lastCommit != null
  const msgRef = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    if (active && !shipping) msgRef.current?.focus()
  }, [active, shipping])

  if (lastCommit != null)
    return (
      <ShipStep
        receipt={lastCommit}
        unpushed={unpushed}
        unpushedCount={unpushedCount}
        branch={branch}
        pushReason={reasons.push}
        gh={gh}
        pushOpen={pushOpen}
        setPushOpen={setPushOpen}
        push={push}
        prReason={reasons.pr}
        prBusy={prBusy}
        onOpenPr={onOpenPr}
      />
    )
  if (pushOpen || push.failure)
    return (
      <div className="commit-row">
        <div className="commit-actions">
          <PushControl
            unpushed={unpushed}
            unpushedCount={unpushedCount}
            branch={branch}
            reason={reasons.push}
            gh={gh}
            pushOpen={pushOpen}
            setPushOpen={setPushOpen}
            push={push}
          />
        </div>
      </div>
    )
  return (
    <div className="commit-fit">
      <div className="commit-row">
        <div className="commit-msg">
          <div className="cm-summary">
            <textarea
              ref={msgRef}
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              onKeyDown={onMsgKey}
              placeholder="Commit message — a concise summary line; the PR carries the long description"
              aria-label="Commit message"
            />
            <span className={`cm-count${firstLineLen > SUBJECT_GUIDELINE ? ' over' : ''}`}>{firstLineLen}</span>
          </div>
          <button
            className={`cm-gen${draftBusy ? ' busy' : ''}`}
            disabled={draftDisabled}
            aria-disabled={draftDisabled}
            aria-busy={draftBusy}
            onClick={onDraft}
            data-tip="Draft message"
            aria-label="Generate commit message"
          >
            <GenerateGlyph />
          </button>
        </div>
        <div className="commit-actions">
          <button
            className="cmt-btn primary"
            disabled={commitDisabled}
            aria-disabled={commitDisabled}
            data-tip={reasons.commit ?? 'Commit'}
            {...(reasons.commit ? {} : keyTip('commit'))}
            onClick={() => {
              log('commit', { files: includedCount })
              onCommit(false)
            }}
          >
            Commit{includedCount > 0 ? ` ${includedCount} file${includedCount === 1 ? '' : 's'}` : ''}
          </button>
          {buildNote && (
            <div className="build-note" role="status">
              <Caution />
              <span>
                Kept <code>{buildNote.kept}</code> references <code>{buildNote.leftOut}</code>, which
                you’ve left out — this commit may not build on its own.
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function ShipStep({
  receipt,
  unpushed,
  unpushedCount,
  branch,
  pushReason,
  gh,
  pushOpen,
  setPushOpen,
  push,
  prReason,
  prBusy,
  onOpenPr
}: {
  receipt: CommitReceipt
  unpushed: UnpushedCommit[]
  unpushedCount: number
  branch: string | null
  pushReason: string | null
  gh: boolean
  pushOpen: boolean
  setPushOpen: (open: boolean) => void
  push: PushFlow
  prReason: string | null
  prBusy: boolean
  onOpenPr: () => void
}): React.JSX.Element {
  const prDisabled = prReason != null || prBusy
  const files = `${receipt.count} file${receipt.count === 1 ? '' : 's'}`
  return (
    <div className="commit-fit">
      <div className="commit-row">
        <div className="commit-saved" role="status">
          <svg className="cs-check" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 8.5L6.5 12 13 4.5" />
          </svg>
          <span>
            Committed <b>{files}</b>
            {receipt.sha && (
              <>
                <FactDot />
                <span className="cs-sha">{receipt.sha}</span>
              </>
            )}{' '}
            — ship it?
          </span>
        </div>
        <div className="commit-actions">
          <PushControl
            unpushed={unpushed}
            unpushedCount={unpushedCount}
            branch={branch}
            reason={pushReason}
            gh={gh}
            pushOpen={pushOpen}
            setPushOpen={setPushOpen}
            push={push}
          />
          <div className="pr-wrap">
            <button
              className="cmt-btn"
              disabled={prDisabled}
              aria-disabled={prDisabled}
              data-tip={prReason ?? undefined}
              onClick={onOpenPr}
            >
              {prBusy ? 'Opening PR…' : 'Open a pull request'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
