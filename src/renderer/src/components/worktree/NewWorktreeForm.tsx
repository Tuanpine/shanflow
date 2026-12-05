// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import type { ProjectId, SessionId } from '@shared/protocol'
import { freeName, typedWorktreeName, worktreeBranch, worktreeNameFromTitle } from '@shared/worktree-names'
import { useStore, freeBandName, bandNameTaken } from '../../store'
import { IsoMark, Plus } from '../icons'
import { isComposing } from '../lib/keyboard'
import { keyText } from '../lib/chords'
import { useModalFocus } from '../lib/overlay/useModalFocus'
import { onEscape } from '../lib/overlay/escape'
import { NAME_USED, type WorktreeRetry } from '../../store/slices/worktree'
import { trace } from '../lib/trace'
import { BranchList } from './BranchList'
import { nameFromBranch, type BranchChoice } from './branch-pick'
import './worktree.css'

const log = trace('sidebar')

export function NewWorktreeForm() {
  const projectId = useStore((s) => s.wtNaming)
  if (!projectId) return null
  return <Form key={projectId} projectId={projectId} />
}

function firstName(projectId: ProjectId, moving: SessionId | undefined): string {
  const s = useStore.getState()
  const title = moving && s.sessions.find((x) => x.id === moving)?.title
  const base = title ? worktreeNameFromTitle(title) : ''
  return base ? freeName(base, (n) => bandNameTaken(s, projectId, n)) : freeBandName(s, projectId, (n) => `worktree-${n}`)
}

function BranchFact({ branch, base }: { branch: string; base: string | null }) {
  return (
    <div className="pick fact" id="wf-br-v">
      <span className="ic"><Plus /></span>
      <span className="v">{branch}</span>
      <span className="m">{base ? `new from ${base}` : 'new'}</span>
    </div>
  )
}

function CarryLine({ carry }: { carry: number | null | undefined }) {
  if (!carry) return null
  return (
    <p className="wf-carry">
      <b>{carry === 1 ? '1 changed file' : `${carry} changed files`}</b> in the project folder move with it
    </p>
  )
}

const COPY = {
  create: { title: 'New worktree', go: 'Create', cls: 'sheet wt-form' },
  move: { title: 'Move to new worktree', go: 'Move', cls: 'sheet wt-form move' }
}

function Form({ projectId }: { projectId: ProjectId }) {
  const git = useStore((s) => s.gitInfo[projectId])
  const createWorktree = useStore((s) => s.createWorktree)
  const moveToWorktree = useStore((s) => s.moveToWorktree)
  const move = useStore((s) => s.wtMove)
  const close = useStore((s) => s.endWorktreeName)
  const [retry] = useState(() => useStore.getState().wtRetry)
  const [name, setName] = useState(() => retry?.name ?? firstName(projectId, useStore.getState().wtMove?.sessionId))
  const [typed, setTyped] = useState(!!retry)
  const [pick, setPick] = useState<BranchChoice>(retry?.pick ?? null)
  const [error, setError] = useState<WorktreeRetry['error'] | null>(retry?.error ?? null)
  const [listOpen, setListOpen] = useState(false)
  const sheetRef = useRef<HTMLDivElement>(null)
  const nameRef = useRef<HTMLInputElement>(null)
  const pickRef = useRef<HTMLButtonElement>(null)
  useModalFocus(sheetRef)
  useEffect(() => {
    if (retry?.error.field === 'branch') return (pickRef.current ?? nameRef.current!).focus()
    nameRef.current!.focus()
    nameRef.current!.select()
  }, [])
  const selectName = (): void => {
    requestAnimationFrame(() => {
      nameRef.current?.focus()
      nameRef.current?.select()
    })
  }

  const copy = move ? COPY.move : COPY.create
  const branch = worktreeBranch(pick, name)
  const base = git?.branch ?? null
  const branchError = git?.isGit === false ? 'Not a git repo' : error?.field === 'branch' ? error.text : null

  const create = (): void => {
    if (!name) return selectName()
    if (bandNameTaken(useStore.getState(), projectId, name)) {
      setError({ field: 'name', text: NAME_USED })
      return selectName()
    }
    if (move) {
      log('worktree-move', { projectId, sessionId: move.sessionId })
      return void moveToWorktree(move.sessionId, name)
    }
    log('worktree-create', { projectId, existing: !!pick?.existing })
    void createWorktree(projectId, name, pick)
  }
  const choose = (next: BranchChoice): void => {
    setPick(next)
    if (next && !typed) setName(nameFromBranch(next.name))
    setError(null)
    setListOpen(false)
    selectName()
  }
  const escape = onEscape(close)
  const onKeyDown = (e: KeyboardEvent): void => {
    if (isComposing(e) || e.defaultPrevented) return
    if (e.key === 'Escape') escape(e)
    else if (e.key === 'Enter' && !(e.target instanceof HTMLButtonElement)) {
      e.preventDefault()
      create()
    }
  }

  return (
    <div className="exit-scrim" onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <div
        ref={sheetRef}
        className={copy.cls}
        role="dialog"
        aria-modal="true"
        aria-label={copy.title}
        tabIndex={-1}
        onKeyDown={onKeyDown}
        onMouseDown={() => listOpen && setListOpen(false)}
      >
        <div className="sheet-head">
          <b>{copy.title}</b>
        </div>
        <div className="wf-grid">
          <label className="k" htmlFor="wf-name">Name</label>
          <div className="c">
            <input
              ref={nameRef}
              id="wf-name"
              className="fld"
              spellCheck={false}
              autoComplete="off"
              value={name}
              onChange={(e) => {
                setName(typedWorktreeName(e.target.value))
                setTyped(true)
                setError(null)
              }}
            />
            {error?.field === 'name' && <div className="wf-err" role="alert">{error.text}</div>}
          </div>
          <span className="k" id="wf-br-k">Branch</span>
          <div className="c">
            {move ? <BranchFact branch={branch} base={base} /> : <button
              ref={pickRef}
              type="button"
              className="pick"
              aria-haspopup="menu"
              aria-expanded={listOpen}
              aria-labelledby="wf-br-k wf-br-v"
              onMouseDown={(e) => e.stopPropagation()}
              onClick={() => setListOpen((o) => !o)}
            >
              <span className="ic">{pick?.existing ? <IsoMark /> : <Plus />}</span>
              <span className="v" id="wf-br-v">{branch}</span>
              {!pick?.existing && <span className="m">{base ? `new from ${base}` : 'new'}</span>}
              <svg className="chev" viewBox="0 0 10 10" aria-hidden="true">
                <path d="M2 4l3 3 3-3" />
              </svg>
            </button>}
            {listOpen && (
              <BranchList
                git={git}
                base={base}
                name={name}
                pick={pick}
                onPick={choose}
                onClose={() => {
                  setListOpen(false)
                  pickRef.current?.focus()
                }}
              />
            )}
            {branchError && <div className="wf-err" role="alert">{branchError}</div>}
          </div>
        </div>
        <CarryLine carry={move?.carry} />
        <div className="sheet-actions">
          <button type="button" className="btn" onClick={close}>
            Cancel <span className="key">{keyText({ key: 'Escape' })}</span>
          </button>
          <button type="button" className="btn primary" onClick={create}>
            {copy.go} <span className="key">{keyText({ key: 'Enter' })}</span>
          </button>
        </div>
      </div>
    </div>
  )
}
