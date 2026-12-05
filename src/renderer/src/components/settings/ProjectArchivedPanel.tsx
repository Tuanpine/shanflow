// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useState } from 'react'
import type { Project, Session } from '@shared/protocol'
import { useStore } from '../../store'
import { relAgo } from '../../store/format'
import { FilterField } from '../lib/FilterField'
import { trace } from '../lib/trace'
import { onFilterEscape } from '../lib/overlay/escape'
import { DeleteSessionSheet } from '../sidebar/FamilySheets'

const log = trace('settings')

const WEEK_MS = 7 * 24 * 60 * 60 * 1000

function filedLine(archivedAt: number | undefined): string {
  if (archivedAt === undefined) return 'Archived'
  if (Date.now() - archivedAt <= WEEK_MS) return `Archived ${relAgo(archivedAt)}`
  const day = new Date(archivedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
  return `Archived ${day}`
}

export function ProjectArchivedPanel({ project }: { project: Project }) {
  const archivedSessions = useStore((s) => s.archivedSessions)
  const restoreSession = useStore((s) => s.restoreSession)
  const [query, setQuery] = useState('')
  const [deleting, setDeleting] = useState<Session | null>(null)

  const filed = archivedSessions
    .filter((s) => s.projectId === project.id)
    .sort((a, b) => (b.archivedAt ?? b.lastActiveAt) - (a.archivedAt ?? a.lastActiveAt))
  const q = query.trim().toLowerCase()
  const shown = filed.filter((s) => !q || s.title.toLowerCase().includes(q))

  const restore = (s: Session): void => {
    log('archived-restore', { sid: s.id })
    void restoreSession(s.id)
  }

  return (
    <>
      <FilterField
        icon
        className="arch-search"
        onClear={() => setQuery('')}
        placeholder="Filter archived sessions"
        aria-label="Filter archived sessions"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={onFilterEscape(query, () => setQuery(''))}
      />

      {shown.map((s) => (
        <div className="arch-item" key={s.id}>
          <div className="set-row arch-row">
            <div className="info">
              <b>{s.title}</b>
              <span>{filedLine(s.archivedAt)}</span>
            </div>
            <div className="ctl arch-acts">
              <button
                type="button"
                className="arch-act"
                data-tip="Restore session"
                onClick={() => restore(s)}
              >
                Restore
              </button>
              <button
                type="button"
                className="arch-act del"
                data-tip="Delete forever"
                onClick={() => setDeleting(s)}
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      ))}

      {deleting && <DeleteSessionSheet session={deleting} onClose={() => setDeleting(null)} />}

      {filed.length === 0 ? (
        <div className="arch-empty">
          <b>Nothing archived</b>
          <span>Sessions you archive are filed here — ready to restore anytime.</span>
        </div>
      ) : (
        shown.length === 0 && (
          <div className="arch-empty">
            <b>No archived sessions match “{query.trim()}”</b>
          </div>
        )
      )}
    </>
  )
}
