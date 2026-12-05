// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { ScopeChip, type ReviewScope } from '../changes/ScopeChip'
import { type DockHeadVM } from './reviewVm'
import { shownDiff } from '../../review/history/historyModel'
import { FactDot } from '../lib/FactDot'

function HeadScope({ rx, sessionId }: { rx: DockHeadVM; sessionId: string }): React.JSX.Element {
  const { worktree, revScope, setRevScope, lastTurn, turnScoped, scopeToLastTurn } = rx
  const vm = rx.history
  const onScope = (sc: ReviewScope): void => {
    vm?.leave()
    setRevScope(sc)
  }
  const onTurn = scopeToLastTurn && ((): void => (vm?.leave(), scopeToLastTurn()))
  return (
    <>
      <ScopeChip
        sessionId={sessionId}
        scope={revScope}
        onScope={onScope}
        base={worktree?.base}
        turn={lastTurn}
        turnOn={turnScoped}
        onTurnScope={onTurn}
        history={vm}
      />
      <span className="sc-dot" aria-hidden="true">
        <FactDot />
      </span>
    </>
  )
}

function HeadStats({ rx }: { rx: DockHeadVM }): React.JSX.Element {
  const h = rx.history?.state
  const sum = h?.shown ? shownDiff(h) : rx.activeSummary
  const count = h?.shown ? (sum?.files.length ?? 0) : rx.files.length
  return (
    <span className="stats">
      <span className="files">
        {count} file{count === 1 ? '' : 's'}
      </span>
      <span className="delta">
        <span className="add">+{sum?.additions ?? 0}</span>
        <span className="del">−{sum?.deletions ?? 0}</span>
      </span>
    </span>
  )
}

export function DockHead({ rx }: { rx: DockHeadVM }): React.JSX.Element {
  const { worktree, activeId, changes, toggleTm } = rx
  return (
    <div className="dock-head">
      {worktree && (
        <span
          className="rev-iso"
          data-tip="Isolated worktree"
        >
          <span className="wt">
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.5}>
              <line x1="4" y1="2" x2="4" y2="10" strokeLinecap="round" />
              <circle cx="12" cy="4" r="2" />
              <circle cx="4" cy="12" r="2" />
              <path d="M12 6a6 6 0 0 1-6 6" strokeLinecap="round" />
            </svg>
            <span className="br">{worktree.branch}</span>
          </span>
        </span>
      )}
      {activeId != null && changes?.isGit && <HeadScope rx={rx} sessionId={activeId} />}
      <HeadStats rx={rx} />
      <span className="dspacer" />
      <button
        className="dh-act"
        data-tip="Time Machine"
        aria-label="Time Machine"
        onClick={toggleTm}
      >
        <TmClock />
      </button>
    </div>
  )
}

export function TmClock(): React.JSX.Element {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.5}>
      <path d="M8 5v3l2 1.5" />
      <path d="M13.7 8A5.7 5.7 0 1 1 8 2.3c2.3 0 4.2 1.3 5.1 3.2" />
      <path d="M13.5 2.5v3h-3" />
    </svg>
  )
}
