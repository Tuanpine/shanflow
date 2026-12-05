// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { Fragment, useEffect, useState } from 'react'
import { useStore } from '../store'
import { ChangesBrowser } from './changes/ChangesBrowser'
import { TreeRowMenu, type TreeMenuTarget } from '../fileviewer/TreeRowMenu'
import { DockHead } from './review/DockHead'
import type { DockHeadVM } from './review/reviewVm'
import { RecapRow } from './changes/RecapRow'
import { PanelIntegrate } from './changes/PanelIntegrate'
import { IntegrateMenu } from './changes/IntegrateMenu'
import { HistoryMaster } from './changes/HistoryMaster'
import { CommitScope, commitFileOnScreen } from './changes/CommitScope'
import { useChangesDockVm } from './changes/useChangesDockVm'
import { changesTreeView } from './changes/changesView'
import { useLastTurnFrame } from './changes/lastTurn'
import { PushAskConfirm } from './changes/PushAskConfirm'
import { PushFailure } from './changes/push/PushFailure'
import type { ReviewScope } from './changes/ScopeChip'
import type { CommitPick } from './changes/ChangesTreeRows'
import { sessionRoot, type VcsState } from '@shared/protocol'

function PanelHead({ rx }: { rx: DockHeadVM }): React.JSX.Element | null {
  return rx.changes?.isGit || rx.worktree != null ? <DockHead rx={rx} /> : null
}

function useFacetCommitPick(
  activeId: string | null,
  branchScoped: boolean,
  vcs: VcsState | null
): CommitPick | null {
  const commitOpen = useStore((s) => s.reviewFull && s.reviewVcs.commitOpen)
  const included = useStore((s) => s.reviewVcs.included)
  const leftOutChanges = useStore((s) => s.reviewVcs.leftOutChanges)
  const toggle = useStore((s) => s.toggleReviewInclude)
  const setAll = useStore((s) => s.setAllReviewIncluded)
  const track = useStore((s) => s.trackReviewFiles)
  if (!commitOpen || branchScoped || !vcs?.git) return null
  return {
    included,
    onToggle: toggle,
    partial: (p) => (leftOutChanges[p]?.length ?? 0) > 0,
    setAll,
    onTrack: (p) => {
      if (activeId) void track(activeId, [p])
    }
  }
}

function FacetRowMenu(props: {
  menu: TreeMenuTarget | null
  onClose: () => void
}): React.JSX.Element | null {
  const activeId = useStore((s) => s.activeId)
  const session = useStore((s) => s.sessions.find((x) => x.id === s.activeId))
  const ignoreFiles = useStore((s) => s.ignoreReviewFiles)
  const showCommit = useStore((s) => s.showGitCommit)
  if (!props.menu) return null
  return (
    <TreeRowMenu
      menu={props.menu}
      projectPath={session ? sessionRoot(session) : undefined}
      acts={{
        git: true,
        onHistory: (path, c) => {
          if (activeId) showCommit(activeId, c, c.path ?? path)
        },
        onIgnore: (path) => {
          if (activeId) void ignoreFiles(activeId, [path])
        }
      }}
      onClose={props.onClose}
    />
  )
}

function useReaderSaysDone(branchScoped: boolean): boolean {
  const done = useStore((s) => s.reviewFull && s.reviewVcs.committedCount != null)
  return done && !branchScoped
}

function EmptyList(props: {
  message: string
  quiet: boolean
  offer: { branch: string; base: string } | null
  onOffer: (base: string) => void
}): React.JSX.Element {
  const { message, quiet, offer, onOffer } = props
  return (
    <div className="flist">
      {!quiet && <div className="empty">{message}</div>}
      {offer && (
        <button className="scope-more" onClick={() => onOffer(offer.base)}>
          Show everything {offer.branch} changed vs {offer.base}
        </button>
      )}
    </div>
  )
}

export function ChangesPanel(): React.JSX.Element {
  const activeId = useStore((s) => s.activeId)
  const changesScope = useStore((s) => s.changesScope)
  const clearChangesScope = useStore((s) => s.clearChangesScope)
  const saveRecapMode = useStore((s) => s.saveReviewRecapMode)
  const watchSessionChanges = useStore((s) => s.watchSessionChanges)
  const unwatchSessionChanges = useStore((s) => s.unwatchSessionChanges)
  const commitBoxOpen = useStore((s) => s.reviewFull && s.reviewVcs.commitOpen)
  const readingPath = useStore((s) => (s.reviewFull ? s.reviewReadingPath : null))
  const tmOn = useStore((s) => s.tmOn)
  const full = useStore((s) => s.reviewFull)
  const [treeMenu, setTreeMenu] = useState<TreeMenuTarget | null>(null)

  const dock = useChangesDockVm(activeId)
  const { worktree, changes, branchScoped, revScope } = dock
  const readerSaysDone = useReaderSaysDone(branchScoped)
  const commit = useFacetCommitPick(activeId, branchScoped, dock.vcs)
  const setRevScope = (sc: ReviewScope): void => {
    clearChangesScope()
    dock.setRevScope(sc)
  }
  const { lastTurn, turnScoped, scopeToLastTurn } = useLastTurnFrame(activeId, branchScoped, setRevScope)

  useEffect(() => {
    if (!activeId) return
    watchSessionChanges(activeId)
    return () => unwatchSessionChanges(activeId)
  }, [activeId, watchSessionChanges, unwatchSessionChanges])

  const { files, hiddenByScope, emptyMessage, offer } = changesTreeView({
    dockFiles: dock.files,
    changesScope,
    activeId,
    branchScoped,
    changes,
    revScope,
    branchChanges: dock.branchChanges,
    worktree
  })

  const pushAsk = (
    <Fragment key="push-ask">
      <PushAskConfirm sessionId={activeId} turnRunning={dock.turnRunning} busy={dock.push.busy} onPush={dock.push.push} />
      {dock.push.failure && (
        <div className="pi-fail">
          <PushFailure flow={dock.push} />
        </div>
      )}
    </Fragment>
  )
  if (tmOn)
    return (
      <>
        <HistoryMaster />
        {pushAsk}
      </>
    )

  const head = <PanelHead rx={{ ...dock, setRevScope, lastTurn, turnScoped, scopeToLastTurn }} />
  if (dock.history.state?.shown)
    return (
      <>
        {head}
        <CommitScope
          history={dock.history}
          selectedPath={full ? commitFileOnScreen(dock.history) : undefined}
          onRowContext={setTreeMenu}
        />
        <FacetRowMenu menu={treeMenu} onClose={() => setTreeMenu(null)} />
        {pushAsk}
      </>
    )

  return (
    <>
      {head}
      {files.length === 0 ? (
        <EmptyList
          message={emptyMessage}
          quiet={readerSaysDone}
          offer={offer}
          onOffer={(base) => setRevScope({ kind: 'branch', base })}
        />
      ) : (
        <ChangesBrowser
          files={files}
          selectedPath={readingPath ?? undefined}
          onSelect={(f) => dock.openReview({ file: f.path })}
          commit={commit}
          onRowContext={setTreeMenu}
        />
      )}
      <FacetRowMenu menu={treeMenu} onClose={() => setTreeMenu(null)} />
      {hiddenByScope > 0 && (
        <button
          className="scope-more"
          onClick={clearChangesScope}
          data-tip="Scoped to files this turn edited"
        >
          +{hiddenByScope} more changed this session — show all
        </button>
      )}
      {activeId != null && !branchScoped && files.length > 0 && (
        <RecapRow sessionId={activeId} onModeChange={saveRecapMode} />
      )}
      {commitBoxOpen ? null : worktree != null && activeId != null ? (
        <div className="panel-foot">
          <IntegrateMenu sessionId={activeId} worktree={worktree} />
        </div>
      ) : (
        files.length > 0 && (
          <PanelIntegrate
            vcs={dock.vcs}
            turnRunning={dock.turnRunning}
            pushBusy={dock.push.busy}
            onReview={() => dock.openReview()}
            onOpenPr={() => dock.openReview('pr')}
            onPush={dock.push.push}
          />
        )
      )}
      {pushAsk}
    </>
  )
}
