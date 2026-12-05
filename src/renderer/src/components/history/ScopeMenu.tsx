// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useRef, useState } from 'react'
import type { Project, Session } from '@shared/protocol'
import { ChevronDown, Folder } from '../icons'
import { FilterField } from '../lib/FilterField'
import { useDisclosure } from './disclosure'
import { isComposing } from '../lib/keyboard'
import { closeToButton, menuButtonKeys } from '../lib/menu-nav'
import { FactDot } from '../lib/FactDot'

export function ScopeMenu({
  pool,
  projects,
  ticks,
  sessionPick,
  onChange
}: {
  pool: Session[]
  projects: Project[]
  ticks: string[]
  sessionPick: string | null
  onChange: (projectIds: string[], sessionId: string | null) => void
}) {
  const [open, setOpen] = useState(false)
  const [filter, setFilter] = useState('')
  const rootRef = useRef<HTMLDivElement>(null)
  const findRef = useRef<HTMLInputElement>(null)
  const btnRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const close = (): void => closeToButton(menuRef.current, btnRef.current, () => setOpen(false))
  useDisclosure(rootRef, open, () => setOpen(false))
  useEffect(() => {
    if (open) {
      setFilter('')
      findRef.current?.focus()
    }
  }, [open])

  const projectName = (id: string): string => projects.find((p) => p.id === id)?.name ?? '—'
  const countByProject = new Map<string, number>()
  pool.forEach((s) => countByProject.set(s.projectId, (countByProject.get(s.projectId) ?? 0) + 1))

  const cur = sessionPick
    ? (pool.find((s) => s.id === sessionPick)?.title ?? 'One session')
    : ticks.length === 0
      ? 'All projects'
      : ticks.length === 1
        ? projectName(ticks[0]!)
        : `${ticks.length} projects`

  const t = filter.trim().toLowerCase()
  const visible = pool.filter((s) => !t || s.title.toLowerCase().includes(t))

  return (
    <div className={`dd${open ? ' open' : ''}`} ref={rootRef}>
      <button
        ref={btnRef}
        className="dd-btn"
        aria-haspopup="menu"
        aria-expanded={open}
        data-tip="Scope"
        onClick={() => setOpen((o) => !o)}
      >
        <Folder />
        <span className="dd-cur">{cur}</span>
        <ChevronDown className="cv" />
      </button>
      {open && (
        <div
          ref={menuRef}
          className="dd-menu"
          role="menu"
          aria-label="Search scope"
          onKeyDown={(e) => menuButtonKeys(e, menuRef.current!, close)}
        >
          <button
            role="menuitemradio"
            aria-checked={!sessionPick && ticks.length === 0}
            onClick={() => {
              onChange([], null)
              close()
            }}
          >
            All projects<span className="dd-n">{pool.length} sessions</span>
          </button>
          <div className="dd-sep" />
          <span className="lbl">Projects</span>
          {projects.map((p) => (
            <button
              key={p.id}
              role="menuitemcheckbox"
              aria-checked={ticks.includes(p.id)}
              onClick={() =>
                onChange(
                  ticks.includes(p.id) ? ticks.filter((x) => x !== p.id) : [...ticks, p.id],
                  null
                )
              }
            >
              {p.name}
              <span className="dd-n">{countByProject.get(p.id) ?? 0}</span>
            </button>
          ))}
          <div className="dd-sep" />
          <div className="dd-grp">
            <span className="lbl">One session</span>
            <span className="dd-n">{t ? `${visible.length} / ${pool.length}` : pool.length}</span>
          </div>
          <FilterField
            icon
            className="dd-find"
            ref={findRef}
            placeholder="Filter sessions"
            aria-label="Filter sessions"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            onKeyDown={(e) => {
              if (isComposing(e)) return
              if (e.key === 'Escape' && filter) {
                e.preventDefault()
                e.stopPropagation()
                setFilter('')
              } else if (e.key === 'Enter' && visible.length === 1) {
                onChange([], visible[0]!.id)
                close()
              }
            }}
          />
          <div className="dd-scroll">
            {visible.map((s) => (
              <button
                key={s.id}
                role="menuitemradio"
                aria-checked={sessionPick === s.id}
                className={s.archived ? 'is-arch' : undefined}
                onClick={() => {
                  onChange([], s.id)
                  close()
                }}
              >
                <span className="sn">{s.title}</span>
                <span className="dd-n">
                  {projectName(s.projectId)}
                  {s.archived && (
                    <>
                      <FactDot />
                      archived
                    </>
                  )}
                </span>
              </button>
            ))}
          </div>
          {visible.length === 0 && <div className="dd-none">No session matches</div>}
        </div>
      )}
    </div>
  )
}
