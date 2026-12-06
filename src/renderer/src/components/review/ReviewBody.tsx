// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useCallback, useMemo, type MutableRefObject } from 'react'
import type { FileChange } from '@shared/protocol'
import { ChangesBrowser } from '../changes/ChangesBrowser'
import type { CommitPick } from '../changes/ChangesTreeRows'
import { RecapRow } from '../changes/RecapRow'
import { DockHead } from './DockHead'
import { DiffPane, type ChangePicking } from '../../review/DiffPane'
import { CommitDock } from '../../review/CommitDock'
import { TimeMachine } from '../../review/tm/TimeMachine'
import { HistoryBody } from '../../review/history/HistoryBody'
import type { SideTitle } from '../../review/reader/ReaderBar'
import { fileSteps } from '../../review/reader/fileSteps'
import { type ReviewVM } from './reviewVm'
import { useTextAtRef } from '../../review/useTextAtRef'
import { leftOutCount, offBranch, supportsChangePick, type CommitReceipt } from './reviewLogic'

export function ReviewBody({
  rx,
  dock = false,
  maximized = false,
  openRef
}: {
  rx: ReviewVM
  dock?: boolean
  maximized?: boolean
  openRef?: MutableRefObject<(() => void) | null> | undefined
}): React.JSX.Element {
  const {
    activeId,
    layout,
    setLayoutPersist,
    files,
    selected,
    selectFile,
    branchScoped,
    vcs,
    dockOpen,
    included,
    leftOutChanges,
    toggleChange,
    activeSummary,
    mdView,
    ignore,
    readerOpts,
    toggleReaderOpt,
    setMdViewPersist,
    setIgnorePersist,
    workingFiles,
    selectedPaths,
    turnRunning,
    openDock,
    message,
    setMessage,
    onDraft,
    onCommit,
    doCreatePr,
    loadBranches,
    loadParticipants,
    generatePr,
    branches,
    participants,
    draftBusy,
    commitBusy,
    prBusy,
    prDraftBusy,
    commitFlash,
    commitError,
    lastCommit,
    newSinceCommitOpen,
    refreshCommitDock,
    buildNote,
    pushOpen,
    setPushOpen,
    push,
    saveRecapMode,
    setAllIncluded,
    notice
  } = rx

  const source = useReaderSource(rx)
  const steps = fileSteps(files, selected, selectFile)
  const commitActive = !branchScoped && !!vcs?.git && dockOpen
  const isOut = useCallback(
    (path: string, b: number) => !included.has(path) || (leftOutChanges[path]?.includes(b) ?? false),
    [included, leftOutChanges]
  )
  const perChange = useCallback((f: FileChange) => ignore === 'none' && supportsChangePick(f), [ignore])
  const picking: ChangePicking = useMemo(
    () => ({ active: commitActive, isOut, toggle: toggleChange, perChange }),
    [commitActive, isOut, toggleChange, perChange]
  )

  const past = pastBody(rx, dock)
  if (past) return past
  const { alone, receipt, blank } = bodyState(rx)
  if (blank != null) return <BlankBody rx={rx} dock={dock} line={blank} />
  return (
    <>
      <span className="vh" role="status" aria-live="polite">
        {notice}
      </span>
      <div className={bodyClass({ dock, maximized, done: !!receipt })}>
        {receipt ? (
          <CommitDone receipt={receipt} />
        ) : (
        <>
        {!dock && (
        <aside className="rev-files">
          <DockHead rx={rx} />
          <ChangesBrowser
            files={files}
            selectedPath={selected?.path}
            onSelect={selectFile}
            commit={commitPick(rx)}
          />
          {!branchScoped && activeId != null && (
            <RecapRow sessionId={activeId} onModeChange={saveRecapMode} />
          )}
        </aside>
        )}
        {activeId != null && (alone ?? (
          <DiffPane
            sessionId={source.sessionId}
            fullText={source.fullText}
            selected={selected}
            summary={activeSummary}
            layout={layout}
            mdView={mdView}
            ignore={ignore}
            opts={readerOpts}
            onLayout={setLayoutPersist}
            onMdView={setMdViewPersist}
            onIgnore={setIgnorePersist}
            onOpt={toggleReaderOpt}
            picking={branchScoped ? undefined : picking}
            fileNav={steps.nav}
            files={steps.step}
            startAt={rx.startAt}
            titles={sideTitles(rx)}
            openFile={rx.openFile}
            srcCommit={vcs?.head}
            ownHead={!dock}
            openRef={openRef}
            findings={rx.findings}
          />
        ))}
        </>
        )}
      </div>
      {!branchScoped && vcs?.git && (
        <CommitDock
          fileCount={workingFiles.length}
          includedCount={selectedPaths.length}
          leftOut={leftOutCount(leftOutChanges, included)}
          hasRemote={vcs.remote}
          gh={vcs.gh}
          branch={vcs.branch}
          branches={branches}
          participants={participants}
          unpushed={vcs.unpushed}
          unpushedCount={vcs.unpushed.length}
          turnRunning={turnRunning}
          open={dockOpen}
          setOpen={openDock}
          message={message}
          setMessage={setMessage}
          onDraft={onDraft}
          onCommit={onCommit}
          onCreatePr={doCreatePr}
          onLoadBranches={loadBranches}
          onLoadParticipants={loadParticipants}
          onGeneratePr={generatePr}
          draftBusy={draftBusy}
          commitBusy={commitBusy}
          prBusy={prBusy}
          prDraftBusy={prDraftBusy}
          flash={commitFlash}
          error={commitError}
          lastCommit={lastCommit}
          newSinceOpen={newSinceCommitOpen}
          onRefresh={refreshCommitDock}
          buildNote={buildNote}
          pushOpen={pushOpen}
          setPushOpen={setPushOpen}
          push={push}
        />
      )}
    </>
  )
}

function bodyState(rx: ReviewVM): { alone: React.ReactNode; receipt: CommitReceipt | null; blank: string | null } {
  const alone = rx.findings?.alone
  if (alone) return { alone, receipt: null, blank: null }
  return { alone, receipt: rx.committed, blank: rx.committed == null ? rx.emptyLine : null }
}

function BlankBody({ rx, dock, line }: { rx: ReviewVM; dock: boolean; line: string }): React.JSX.Element {
  return (
    <div className="rev-body">
      {!dock && (
        <aside className="rev-files">
          <DockHead rx={rx} />
        </aside>
      )}
      <div className="changes-blank">
        <div className="box">
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.4}>
            <path d="M4 2.5h5.5L13 6v7.5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-10a1 1 0 0 1 1-1z" />
            <path d="M9 2.5V6h4" />
          </svg>
          <p className="review-empty">{line}</p>
        </div>
      </div>
    </div>
  )
}

function pastBody(rx: ReviewVM, dock: boolean): React.JSX.Element | null {
  if (rx.history?.state?.shown && !dock) return <HistoryBody rx={rx} history={rx.history} />
  if (!rx.tmOn || rx.activeId == null) return null
  const prefs = {
    layout: rx.layout,
    mdView: rx.mdView,
    opts: rx.readerOpts,
    onLayout: rx.setLayoutPersist,
    onMdView: rx.setMdViewPersist,
    onOpt: rx.toggleReaderOpt
  }
  return <TimeMachine sessionId={rx.activeId} prefs={prefs} onExit={rx.toggleTm} />
}

function bodyClass(s: { dock: boolean; maximized: boolean; done: boolean }): string {
  return ['rev-body', !s.done && s.dock && 'md-pane', s.maximized && 'maximized']
    .filter(Boolean)
    .join(' ')
}

function commitPick(rx: ReviewVM): CommitPick | null {
  if (rx.branchScoped || !rx.vcs?.git || !rx.dockOpen) return null
  return {
    included: rx.included,
    onToggle: rx.toggleInclude,
    partial: (p) => (rx.leftOutChanges[p]?.length ?? 0) > 0,
    setAll: rx.setAllIncluded,
    onTrack: (p) => rx.trackFiles([p])
  }
}

const foldsWithText = (f: FileChange | undefined): boolean => !!f && !f.binary && (f.changeType === 'M' || f.changeType === 'R')

function useReaderSource(rx: ReviewVM): { sessionId: string | null; fullText: string | null | undefined } {
  const away = offBranch(rx.revScope)
  const text = useTextAtRef(rx.activeId, away, foldsWithText(rx.selected) ? rx.selected?.path : undefined)
  return away ? { sessionId: null, fullText: text ?? null } : { sessionId: rx.activeId, fullText: undefined }
}

function sideTitles(rx: ReviewVM): SideTitle {
  const away = offBranch(rx.revScope)
  const ref = rx.branchScoped ? rx.branchChanges?.mergeBase?.slice(0, 7) : rx.vcs?.head
  const named = rx.branchChanges?.base ?? 'base'
  const base = away ? named : rx.branchScoped ? `${named} · merge base` : 'HEAD'
  return {
    base: (
      <>
        <span>{base}</span>
        {ref && <span className="ref">{ref}</span>}
      </>
    ),
    current: <span className="now">{away ?? 'Current'}</span>
  }
}

function CommitDone({ receipt }: { receipt: CommitReceipt }): React.JSX.Element {
  return (
    <div className="commit-done">
      <div className="box">
        <b>Nothing to commit</b>
        {receipt.sha && (
          <span>
            Your work is saved in <code>{receipt.sha}</code>
          </span>
        )}
      </div>
    </div>
  )
}
