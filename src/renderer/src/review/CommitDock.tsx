// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useState } from 'react'
import type { BranchInfo, PrDraft, PrParticipant, UnpushedCommit } from '@shared/protocol'
import type { CommitReceipt } from '../components/review/reviewLogic'
import { ChevronDown } from '../components/icons'
import { isComposing } from '../components/lib/keyboard'
import { Facts } from '../components/lib/FactDot'
import { CommitBox } from './CommitBox'
import type { PushFlow } from '../components/changes/push/usePushFlow'
import { PrForm } from './PrForm'
import { VcsOutput } from './VcsOutput'

const CloseX = (): React.JSX.Element => (
  <svg fill="none" stroke="currentColor" strokeWidth={1.6} viewBox="0 0 16 16">
    <path d="M4 4l8 8M12 4l-8 8" />
  </svg>
)
const Clock = (): React.JSX.Element => (
  <svg fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 16 16">
    <path d="M8 5v3l2 1.5" />
    <path d="M13.7 8A5.7 5.7 0 1 1 8 2.3c2.3 0 4.2 1.3 5.1 3.2" />
    <path d="M13.5 2.5v3h-3" />
  </svg>
)

export function CommitDock({
  fileCount,
  includedCount,
  leftOut = 0,
  hasRemote,
  gh,
  branch,
  branches,
  participants,
  unpushedCount,
  turnRunning,
  open,
  setOpen,
  message,
  setMessage,
  onDraft,
  onCommit,
  onCreatePr,
  onLoadBranches,
  onLoadParticipants,
  onGeneratePr,
  draftBusy,
  commitBusy,
  prBusy,
  prDraftBusy,
  flash,
  error,
  lastCommit,
  newSinceOpen,
  onRefresh,
  buildNote,
  unpushed,
  pushOpen,
  setPushOpen,
  push
}: {
  fileCount: number
  includedCount: number
  leftOut?: number
  hasRemote: boolean
  gh: boolean
  branch: string | null
  branches: BranchInfo[] | null
  participants: PrParticipant[] | null
  unpushedCount: number
  turnRunning: boolean
  open: boolean
  setOpen: (open: boolean) => void
  message: string
  setMessage: (v: string) => void
  onDraft: () => void
  onCommit: (thenPush: boolean) => void
  onCreatePr: (draft: PrDraft) => void
  onLoadBranches: () => void
  onLoadParticipants: () => void
  onGeneratePr: (base?: string) => Promise<{ title: string; body: string } | null>
  draftBusy: boolean
  commitBusy: boolean
  prBusy: boolean
  prDraftBusy: boolean
  flash: string | null
  error: string | null
  lastCommit: CommitReceipt | null
  unpushed: UnpushedCommit[]
  pushOpen: boolean
  setPushOpen: (open: boolean) => void
  push: PushFlow
  newSinceOpen?: number
  onRefresh?: () => void
  buildNote?: { kept: string; leftOut: string } | null
}): React.JSX.Element {
  const [prOpen, setPrOpen] = useState(false)

  const onDockKey = (e: React.KeyboardEvent): void => {
    if (!prOpen || e.key !== 'Escape' || e.defaultPrevented || isComposing(e)) return
    e.preventDefault()
    setPrOpen(false)
  }

  const toggleDock = (next: boolean): void => {
    if (!next) setPrOpen(false)
    setOpen(next)
  }

  const head = headLine({ flash, shipping: lastCommit != null, included: includedCount, files: fileCount, leftOut })
  return (
    <div className={`rw-commit${open ? ' open' : ''}${prOpen ? ' pr-open' : ''}`} onKeyDown={onDockKey}>
      <button
        className="commit-toggle"
        aria-expanded={open}
        aria-controls="commit-body"
        onClick={() => toggleDock(!open)}
      >
        <b className="ct-commit">Commit</b>
        <span className={`ct-sum${flash ? ' ok' : ''}`}>
          {head != null && <Facts text={head} />}
        </span>
        <b className="ct-pr">Open a pull request</b>
        <ChevronDown className="chev" />
      </button>
      {open && (
        <button
          className="commit-close"
          aria-label="Close commit box"
          data-tip="Close"
          onClick={() => toggleDock(false)}
        >
          <CloseX />
        </button>
      )}
      <div className="commit-body" id="commit-body" role="region" aria-label="Commit">
        {!prOpen && turnRunning && (
          <div className="cmt-hold" role="status">
            <span className="dot" />
            <span>Turn running — git actions wait</span>
          </div>
        )}
        {!prOpen && (newSinceOpen ?? 0) > 0 && (
          <div className="commit-nudge" role="status">
            <Clock />
            <span>
              <b>
                {newSinceOpen} new change{newSinceOpen === 1 ? '' : 's'}
              </b>{' '}
              since you opened Commit — the draft and selection may be stale.
            </span>
            <button onClick={onRefresh}>Refresh</button>
          </div>
        )}
        {error && <CommitError error={error} />}
        {prOpen ? (
          <PrForm
            branch={branch}
            branches={branches}
            participants={participants}
            busy={prBusy}
            draftBusy={prDraftBusy}
            onSubmit={onCreatePr}
            onCancel={() => setPrOpen(false)}
            onGenerate={onGeneratePr}
            onLoadBranches={onLoadBranches}
            onLoadParticipants={onLoadParticipants}
          />
        ) : (
          <CommitBox
            active={open}
            lastCommit={lastCommit}
            includedCount={includedCount}
            hasRemote={hasRemote}
            gh={gh}
            branch={branch}
            unpushed={unpushed}
            unpushedCount={unpushedCount}
            turnRunning={turnRunning}
            message={message}
            setMessage={setMessage}
            onDraft={onDraft}
            onCommit={onCommit}
            onOpenPr={() => setPrOpen(true)}
            draftBusy={draftBusy}
            commitBusy={commitBusy}
            prBusy={prBusy}
            buildNote={buildNote ?? null}
            pushOpen={pushOpen}
            setPushOpen={setPushOpen}
            push={push}
          />
        )}
      </div>
    </div>
  )
}

function headLine(o: { flash: string | null; shipping: boolean; included: number; files: number; leftOut: number }): string | null {
  if (o.flash) return o.flash
  if (o.shipping) return null
  if (o.files === 0) return 'Nothing to commit'
  const held = o.leftOut > 0 ? ` · ${o.leftOut} change${o.leftOut === 1 ? '' : 's'} left out` : ''
  return `${o.included} of ${o.files} file${o.files === 1 ? '' : 's'}${held}`
}

function CommitError({ error }: { error: string }): React.JSX.Element {
  const headline = error.split('\n', 1)[0]!
  const multiline = error.length > headline.length
  return (
    <div className="cmt-err" role="alert" data-tip={error}>
      <span className="x">✕</span>
      <span className="cmt-err-txt">{headline}</span>
      {multiline && <VcsOutput text={error} />}
    </div>
  )
}
