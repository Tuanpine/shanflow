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
import { leftOutCount, supportsChangePick, type CommitReceipt } from './reviewLogic'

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
    emptyLine,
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
    committed,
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
  if (committed == null && emptyLine != null)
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
            <p className="review-empty">{emptyLine}</p>
          </div>
        </div>
      </div>
    )
  return (
    <>
      <span className="vh" role="status" aria-live="polite">
        {notice}
      </span>
      <div className={bodyClass({ dock, maximized, done: !!committed })}>
        {committed ? (
          <CommitDone receipt={committed} />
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
        {activeId != null && (
          <DiffPane
            sessionId={activeId}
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
          />
        )}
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

function sideTitles(rx: ReviewVM): SideTitle {
  const ref = rx.branchScoped ? rx.branchChanges?.mergeBase?.slice(0, 7) : rx.vcs?.head
  const base = rx.branchScoped ? `${rx.branchChanges?.base ?? 'base'} · merge base` : 'HEAD'
  return {
    base: (
      <>
        <span>{base}</span>
        {ref && <span className="ref">{ref}</span>}
      </>
    ),
    current: <span className="now">Current</span>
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
