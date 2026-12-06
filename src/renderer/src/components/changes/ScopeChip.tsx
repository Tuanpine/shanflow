// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useRef, useState } from 'react'
import type { BranchInfo, GitCommit } from '@shared/protocol'
import { tipAgo } from './BranchMenu'
import { useDismiss } from '../lib/overlay/useDismiss'
import { FilterField } from '../lib/FilterField'
import { FactDot } from '../lib/FactDot'
import { trace } from '../lib/trace'
import type { HistoryVM } from '../../review/history/historyModel'
import { CommitPicker } from '../../review/history/CommitPicker'

const log = trace('review')

export type ReviewScope = { kind: 'working' } | { kind: 'branch'; base: string; branch?: string }

export interface LastTurnChanges {
  paths: string
  files: number
  additions: number
  deletions: number
  checkpointUuid?: string | undefined
}

function LastTurnRow({
  turn,
  on,
  onPick
}: {
  turn: LastTurnChanges
  on: boolean
  onPick: () => void
}): React.JSX.Element {
  const delta = [turn.additions > 0 && `+${turn.additions}`, turn.deletions > 0 && `−${turn.deletions}`]
    .filter(Boolean)
    .join(' ')
  return (
    <button className="sp-row" role="menuitemradio" aria-checked={on} onClick={onPick}>
      <svg className="sp-tick" viewBox="0 0 12 12" fill="none" strokeWidth={1.6}>
        <path d="M2 6.5L4.8 9 10 3.5" />
      </svg>
      Last turn
      <span className="sp-sub">
        {turn.files} file{turn.files === 1 ? '' : 's'}
        {delta && <FactDot />}
        {delta}
      </span>
    </button>
  )
}

type Answer = 'working' | 'turn' | 'base' | 'branch' | 'history'

function answerOf(scope: ReviewScope, base: string | undefined, turnOn: boolean, history: boolean): Answer {
  if (history) return 'history'
  if (turnOn) return 'turn'
  if (scope.kind === 'working') return 'working'
  return scope.base === base && !scope.branch ? 'base' : 'branch'
}

function chipLabel(answer: Answer, scope: ReviewScope, hash: string | undefined): React.ReactNode {
  if (answer === 'history')
    return (
      <>
        Commit <code>{hash?.slice(0, 7)}</code>
      </>
    )
  if (answer === 'turn') return 'Last turn'
  return scope.kind === 'branch' ? `${scope.branch ?? ''} vs ${scope.base}`.trimStart() : 'Working changes'
}

function HistoryRow({ on, onPick }: { on: boolean; onPick: () => void }): React.JSX.Element {
  return (
    <>
      <div className="sp-sep" role="separator" />
      <button className="sp-row" role="menuitemradio" aria-checked={on} onClick={onPick}>
        <svg className="sp-tick" viewBox="0 0 12 12" fill="none" strokeWidth={1.6}>
          <path d="M2 6.5L4.8 9 10 3.5" />
        </svg>
        History…<span className="sp-sub">commits</span>
        <svg className="sp-chev" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
          <path d="M4.5 2.5 8 6l-3.5 3.5" />
        </svg>
      </button>
    </>
  )
}

function BackRow({ onBack }: { onBack: () => void }): React.JSX.Element {
  return (
    <button className="sp-back" onClick={onBack}>
      <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
        <path d="M7.5 2.5 4 6l3.5 3.5" />
      </svg>
      Back
    </button>
  )
}

const TICK = (
  <svg className="sp-tick" viewBox="0 0 12 12" fill="none" strokeWidth={1.6}>
    <path d="M2 6.5L4.8 9 10 3.5" />
  </svg>
)

function BranchesView({ sessionId, scope, onPick }: { sessionId: string; scope: ReviewScope; onPick: (base: string) => void }): React.JSX.Element {
  const [branches, setBranches] = useState<BranchInfo[] | null>(null)
  const [query, setQuery] = useState('')
  const searchRef = useRef<HTMLInputElement>(null)
  useEffect(() => {
    searchRef.current?.focus()
    window.api
      .listBranches(sessionId)
      .then(setBranches)
      .catch(() => setBranches([]))
  }, [sessionId])
  const q = query.trim().toLowerCase()
  const hits = (branches ?? []).filter((b) => b.name.toLowerCase().includes(q))
  const on = (name: string): boolean => scope.kind === 'branch' && !scope.branch && scope.base === name
  return (
    <>
      <FilterField
        icon
        className="branch-search"
        ref={searchRef}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Find a branch…"
        aria-label="Find a branch"
      />
      <div className="branch-list">
        {branches == null ? (
          <div className="b-empty">Loading branches…</div>
        ) : hits.length === 0 ? (
          <div className="b-empty">No branches match.</div>
        ) : (
          hits.map((b) => (
            <button
              key={b.name}
              className={`brow${on(b.name) ? ' on' : ''}`}
              role="menuitemradio"
              aria-checked={on(b.name)}
              onClick={() => onPick(b.name)}
            >
              <svg className="tick" viewBox="0 0 12 12" fill="none" strokeWidth={1.6}>
                <path d="M2 6.5L4.8 9 10 3.5" />
              </svg>
              {b.name}
              <span className="meta">{b.isDefault ? 'default' : tipAgo(b.lastCommitAt)}</span>
            </button>
          ))
        )}
      </div>
    </>
  )
}

interface ModesProps {
  answer: Answer
  base?: string | undefined
  turn?: LastTurnChanges | null | undefined
  history: boolean
  onWorking: () => void
  onTurn?: (() => void) | undefined
  onBase: (base: string) => void
  onBranches: () => void
  onCommits: () => void
}

function ModesView({ answer, base, turn, history, onWorking, onTurn, onBase, onBranches, onCommits }: ModesProps): React.JSX.Element {
  return (
    <div className="sp-modes">
      <button className="sp-row" role="menuitemradio" aria-checked={answer === 'working'} onClick={onWorking}>
        {TICK}
        Working changes<span className="sp-sub">uncommitted</span>
      </button>
      {turn != null && onTurn && <LastTurnRow turn={turn} on={answer === 'turn'} onPick={onTurn} />}
      {base != null && (
        <button className="sp-row" role="menuitemradio" aria-checked={answer === 'base'} onClick={() => onBase(base)}>
          {TICK}
          vs {base}
          <span className="sp-sub">everything this branch changed</span>
        </button>
      )}
      <button className="sp-row" role="menuitemradio" aria-checked={answer === 'branch'} onClick={onBranches}>
        {TICK}
        Compare to a branch…
        <svg className="sp-chev" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
          <path d="M4.5 2.5 8 6l-3.5 3.5" />
        </svg>
      </button>
      {history && <HistoryRow on={answer === 'history'} onPick={onCommits} />}
    </div>
  )
}

function CommitsView({ history, onPick }: { history: HistoryVM; onPick: (c: GitCommit) => void }): React.JSX.Element {
  return (
    <CommitPicker
      page={history.state ?? { commits: [], more: false, loading: true, loaded: false }}
      shown={history.state?.shown?.hash}
      empty="No commits yet"
      onMore={history.more}
      onPick={onPick}
    />
  )
}

type View = 'modes' | 'branches' | 'commits'

export function ScopeChip({
  sessionId,
  scope,
  onScope,
  base,
  turn,
  turnOn,
  onTurnScope,
  history
}: {
  sessionId: string
  scope: ReviewScope
  onScope: (scope: ReviewScope) => void
  base?: string | undefined
  turn?: LastTurnChanges | null | undefined
  turnOn?: boolean | undefined
  onTurnScope?: (() => void) | undefined
  history?: HistoryVM | undefined
}): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const [view, setView] = useState<View>('modes')
  const [cap, setCap] = useState<number | undefined>(undefined)
  const wrapRef = useRef<HTMLDivElement>(null)

  const close = (): void => {
    setOpen(false)
    setView('modes')
  }
  const pick = (go: () => void) => (): void => {
    close()
    go()
  }
  const pickBranch = (b: string): void => {
    log('scope.branch', { sid: sessionId, base: b })
    pick(() => onScope({ kind: 'branch', base: b }))()
  }
  const toCommits = (): void => {
    log('scope.history', { sid: sessionId })
    const panel = wrapRef.current?.closest('.dock-head')?.clientWidth
    setCap(panel ? panel - 16 : undefined)
    setView('commits')
    history?.list()
  }
  useDismiss(open, wrapRef, close)

  const shown = history?.state?.shown
  const answer = answerOf(scope, base, !!turnOn, !!shown)
  const wide = view === 'commits'
  return (
    <div className={`scope${open ? ' open' : ''}`} ref={wrapRef}>
      <button
        className="scope-btn"
        aria-haspopup="menu"
        aria-expanded={open}
        data-tip="Compare scope"
        onClick={() => (open ? close() : setOpen(true))}
      >
        <span className="sc-label">{chipLabel(answer, scope, shown?.hash)}</span>
        <svg className="sc-cv" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth={1.5}>
          <path d="M2 4l3 3 3-3" />
        </svg>
      </button>
      {open && (
        <div className={`scope-pop${wide ? ' wide' : ''}`} style={wide ? { maxWidth: cap } : undefined} role="menu" aria-label="Compare scope">
          {view === 'modes' ? (
            <ModesView
              answer={answer}
              base={base}
              turn={turn}
              history={!!history}
              onWorking={pick(() => onScope({ kind: 'working' }))}
              onTurn={onTurnScope && pick(onTurnScope)}
              onBase={pickBranch}
              onBranches={() => setView('branches')}
              onCommits={toCommits}
            />
          ) : (
            <div className={view === 'commits' ? 'sp-commits' : 'sp-branches'}>
              <BackRow onBack={() => setView('modes')} />
              {view === 'commits' && history ? (
                <CommitsView history={history} onPick={(c) => pick(() => history.show(c))()} />
              ) : (
                <BranchesView sessionId={sessionId} scope={scope} onPick={pickBranch} />
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
