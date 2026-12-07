// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { VcsState } from '@shared/protocol'
import { CommitDock } from '../../review/CommitDock'
import { leftOutCount } from './reviewLogic'
import type { CommitVM } from './reviewVm'

export function CommitFoot({ cv, vcs }: { cv: CommitVM; vcs: VcsState }): React.JSX.Element {
  return (
    <CommitDock
      fileCount={cv.workingFiles.length}
      includedCount={cv.selectedPaths.length}
      leftOut={leftOutCount(cv.leftOutChanges, cv.included)}
      hasRemote={vcs.remote}
      gh={vcs.gh}
      branch={vcs.branch}
      branches={cv.branches}
      participants={cv.participants}
      unpushed={vcs.unpushed}
      unpushedCount={vcs.unpushed.length}
      turnRunning={cv.turnRunning}
      open={cv.dockOpen}
      setOpen={cv.openDock}
      message={cv.message}
      setMessage={cv.setMessage}
      onDraft={cv.onDraft}
      onCommit={cv.onCommit}
      onCreatePr={cv.doCreatePr}
      onLoadBranches={cv.loadBranches}
      onLoadParticipants={cv.loadParticipants}
      onGeneratePr={cv.generatePr}
      draftBusy={cv.draftBusy}
      commitBusy={cv.commitBusy}
      prBusy={cv.prBusy}
      prDraftBusy={cv.prDraftBusy}
      flash={cv.commitFlash}
      error={cv.commitError}
      lastCommit={cv.lastCommit}
      newSinceOpen={cv.newSinceCommitOpen}
      onRefresh={cv.refreshCommitDock}
      buildNote={cv.buildNote}
      pushOpen={cv.pushOpen}
      setPushOpen={cv.setPushOpen}
      push={cv.push}
    />
  )
}
