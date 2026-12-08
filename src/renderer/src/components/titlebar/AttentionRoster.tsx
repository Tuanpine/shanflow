// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useMemo, useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { projectsForWorkspace, useStore } from '../../store'
import { shownStatuses } from '../../store/session-status'
import { taskActiveSessions, withActiveTasks } from '../../store/task-active'
import { useAppPopover } from '../lib/overlay/useAppPopover'
import { sessionAsks } from '../lib/presence'
import { HistoryGlyph } from '../icons'
import { useNow } from '../lib/useNow'
import { trace } from '../lib/trace'
import { keyTip } from '../lib/chords'
import { recentRows, setRecentOpener, type RecentRow } from './recent-roster'
import { RecentList } from './RecentList'
import { usage } from '../../usage'

const log = trace('app')

export function AttentionRoster() {
  const { open, ref, close, setOpen } = useAppPopover()
  const [start, setStart] = useState<string | null>(null)
  const openSession = useStore((s) => s.openSession)
  const clearTurnNotices = useStore((s) => s.clearTurnNotices)

  const sessions = useStore((s) => s.sessions)
  const projects = useStore((s) => s.projects)
  const workspaceId = useStore((s) => s.activeWorkspaceId)
  const statuses = useStore((s) => shownStatuses(s))
  const active = useStore(taskActiveSessions)
  const localStatusAt = useStore((s) => s.localStatusAt)
  const unseen = useStore((s) => s.unseen)
  const offlineMap = useStore((s) => s.offline)
  const asks = useStore(useShallow((s) => sessionAsks(shownStatuses(s), s.threads)))
  const { counts, recent } = useMemo(() => {
    const n = { wait: 0, run: 0, halt: 0 }
    const rows: RecentRow[] = []
    const here = new Set(projectsForWorkspace(projects, workspaceId).map((p) => p.id))
    for (const sess of sessions) {
      if (sess.archived || !here.has(sess.projectId)) continue
      const status = withActiveTasks(statuses[sess.id] ?? sess.status, active[sess.id])
      const seen = unseen[sess.id] ?? false
      if (status === 'awaiting-permission' || status === 'awaiting-input') n.wait++
      else if (status === 'running') n.run++
      else if (status === 'stopped') n.halt++
      rows.push({
        id: sess.id,
        title: sess.title,
        status,
        unseen: seen,
        offline: offlineMap[sess.id] ?? false,
        since: localStatusAt[sess.id] ?? sess.lastActiveAt,
        ask: asks[sess.id]
      })
    }
    return { counts: n, recent: recentRows(rows) }
  }, [sessions, projects, workspaceId, statuses, active, localStatusAt, unseen, offlineMap, asks])

  const now = useNow(open)
  const segments = [
    { cls: 'wait', n: counts.wait, word: 'waiting' },
    { cls: 'run', n: counts.run, word: 'running' },
    { cls: 'halt', n: counts.halt, word: 'stopped' }
  ]
    .filter((s) => s.n > 0)
    .slice(0, 2)
  const any = recent.length > 0
  useEffect(() => {
    setRecentOpener(
      any
        ? (on) => {
            setStart(on)
            setOpen(true)
          }
        : null
    )
    return () => setRecentOpener(null)
  }, [any, setOpen])
  useEffect(() => {
    if (open) clearTurnNotices()
  }, [open, clearTurnNotices])

  if (!any) return null
  const name = ['Recent sessions', ...segments.map((s) => `${s.n} ${s.word}`)].join(' · ')

  const jump = (id: string) => {
    log('roster-jump', { sessionId: id })
    usage.count('recent.opened')
    close()
    void openSession(id)
  }

  return (
    <div className="attn-roster" ref={ref}>
      <button
        className={`tb-btn roster-btn${counts.wait > 0 ? ' waiting' : ''}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={name}
        data-tip={name}
        {...keyTip('recent')}
        onClick={() => {
          setStart(null)
          setOpen((o) => (log('roster', { open: !o }), !o))
        }}
      >
        {segments.length === 0 ? (
          <HistoryGlyph />
        ) : (
          segments.map((s) => (
            <span key={s.cls} className="rg">
              <span className={`s-dot ${s.cls}`} />
              {s.n}
            </span>
          ))
        )}
      </button>
      {open && <RecentList rows={recent} now={now} onJump={jump} start={start} />}
    </div>
  )
}
