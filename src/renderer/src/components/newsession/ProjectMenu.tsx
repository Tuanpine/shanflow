// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { Fragment, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import type { Project, ProjectId, Session } from '@shared/protocol'
import { useStore } from '../../store'
import { ChevronDown, Folder, Plus } from '../icons'
import { FilterField } from '../lib/FilterField'
import './setup-strip.css'
import { isComposing } from '../lib/keyboard'
import { homeRelative } from '../settings/ProjectGeneralPanel'
import { PLAYGROUND_NAME, playgroundDir, playgroundListed } from '../../store/playground'
import { usePopFit } from './pop-fit'

const RECENT_N = 6

function byRecency(projects: Project[], sessions: Session[]): Project[] {
  const last = new Map<string, number>()
  for (const s of sessions) last.set(s.projectId, Math.max(last.get(s.projectId) ?? 0, s.lastActiveAt))
  const at = (p: Project) => last.get(p.id) ?? p.addedAt
  return [...projects].sort((a, b) => at(b) - at(a))
}

interface Group {
  head?: string
  rows: Project[]
}

function groupsFor(ordered: Project[], query: string): Group[] {
  if (ordered.length <= 1) return [{ rows: ordered }]
  if (query) {
    const hits = ordered.filter((p) => `${p.name} ${p.path}`.toLowerCase().includes(query))
    return hits.length ? [{ rows: hits }] : []
  }
  const rest = ordered.slice(RECENT_N).sort((a, b) => a.name.localeCompare(b.name))
  const recent = { head: 'Recent', rows: ordered.slice(0, RECENT_N) }
  return rest.length ? [recent, { head: 'All projects', rows: rest }] : [recent]
}

interface Props {
  projects: Project[]
  selected: Project | undefined
  firstRun: boolean
  playgroundPicked: boolean
  onPick(id: ProjectId): void
  onPickPlayground(): void
  onAdd(): void
}

export function ProjectMenu({ projects, selected, firstRun, playgroundPicked, onPick, onPickPlayground, onAdd }: Props) {
  const sessions = useStore((s) => s.sessions)
  const pinPlayground = useStore((s) => !firstRun && !playgroundListed(s.projects))
  const [open, setOpen] = useState(false)
  const [find, setFind] = useState('')
  const [kb, setKb] = useState(-1)
  const wrapRef = useRef<HTMLSpanElement>(null)
  const pickRef = useRef<HTMLButtonElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const popRef = useRef<HTMLDivElement>(null)
  const fit = usePopFit(popRef, open)
  const byKey = useRef(false)
  const ordered = useMemo(() => byRecency(projects, sessions), [projects, sessions])
  const query = find.trim().toLowerCase()
  const groups = firstRun ? [{ rows: ordered }] : groupsFor(ordered, query)
  const rows = groups.flatMap((g) => g.rows)

  useEffect(() => {
    if (!open) return
    const onDoc = (e: MouseEvent): void => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [open])

  useEffect(() => {
    if (kb >= 0) listRef.current?.querySelectorAll('.m-row')[kb]?.scrollIntoView({ block: 'nearest' })
  }, [kb])

  function toggle(): void {
    setFind('')
    setKb(-1)
    setOpen(!open)
  }

  function pick(p: Project): void {
    setOpen(false)
    if (p.id !== selected?.id) onPick(p.id)
  }

  function pickPlayground(): void {
    setOpen(false)
    onPickPlayground()
  }

  function onFindKey(e: KeyboardEvent<HTMLInputElement>): void {
    if (isComposing(e)) return
    const n = rows.length
    if (!n) return
    if (e.key === 'ArrowDown') setKb(Math.min(n - 1, kb + 1))
    else if (e.key === 'ArrowUp') setKb(Math.max(0, kb - 1))
    else if (e.key === 'Enter') pick(rows[Math.max(0, kb)]!)
    else return
    e.preventDefault()
  }

  function onKey(e: KeyboardEvent): void {
    if (e.key !== 'Escape' || !open) return
    e.preventDefault()
    e.stopPropagation()
    setOpen(false)
    if (byKey.current) pickRef.current?.focus()
    else pickRef.current?.blur()
  }

  const playgroundRow = (pinned: boolean) => (
    <button
      className={`m-row${pinned ? ' pp-pg' : ''}`}
      role="menuitemradio"
      aria-checked={playgroundPicked}
      data-tip={homeRelative(playgroundDir(), window.api.homeDir)}
      onClick={pickPlayground}
    >
      <span className="nm">
        <Folder className="bg" />
        <span className="pn">{PLAYGROUND_NAME}</span>
        <span className="val">{playgroundPicked ? 'current' : ''}</span>
      </span>
    </button>
  )

  const row = (p: Project) => {
    const cur = p.id === selected?.id
    return (
      <button
        key={p.id}
        className={`m-row${rows.indexOf(p) === kb ? ' kb' : ''}`}
        role="menuitemradio"
        aria-checked={cur}
        data-tip={homeRelative(p.path, window.api.homeDir)}
        onClick={() => pick(p)}
      >
        <span className="nm">
          <Folder className="bg" />
          <span className="pn">{p.name}</span>
          <span className="val">{cur ? 'current' : ''}</span>
        </span>
      </button>
    )
  }

  return (
    <span className="pick-wrap" ref={wrapRef} onKeyDown={onKey}>
      <button
        ref={pickRef}
        className="ghost proj-pick"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={(e) => {
          byKey.current = e.detail === 0
          toggle()
        }}
      >
        <Folder className="gi" />
        <span className="pp-name">{playgroundPicked ? PLAYGROUND_NAME : (selected?.name ?? 'Choose a folder')}</span>
        <ChevronDown className="chev" />
      </button>
      {open && (
        <div ref={popRef} className={`ctl-pop pick-pop proj-pop open ${fit.className}`} style={fit.style} role="menu" aria-label="Project">
          {!firstRun && ordered.length > 1 && (
            <div className="pp-find">
              <FilterField
                value={find}
                placeholder="Find a project…"
                aria-label="Find a project"
                autoFocus
                onChange={(e) => {
                  setFind(e.target.value)
                  setKb(e.target.value.trim() ? 0 : -1)
                }}
                onKeyDown={onFindKey}
              />
            </div>
          )}
          <div className="pp-list" ref={listRef}>
            {firstRun && playgroundRow(false)}
            {groups.length === 0 ? (
              <div className="pp-empty">No project matches “{find.trim()}”</div>
            ) : (
              groups.map((g) => (
                <Fragment key={g.head ?? 'all'}>
                  {g.head && <div className="bp-lbl">{g.head}</div>}
                  {g.rows.map(row)}
                </Fragment>
              ))
            )}
          </div>
          {pinPlayground && playgroundRow(true)}
          <button
            className="m-row pp-add"
            role="menuitem"
            onClick={() => {
              setOpen(false)
              onAdd()
            }}
          >
            <span className="nm">
              <Plus className="bg" />
              {firstRun ? 'Choose your own folder…' : 'Add project…'}
            </span>
          </button>
        </div>
      )}
    </span>
  )
}
