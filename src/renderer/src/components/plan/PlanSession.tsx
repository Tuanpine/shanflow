// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { Session } from '@shared/protocol'
import { useStore } from '../../store'
import type { State } from '../../store/types'
import { sessionStatus } from '../../store/session-status'
import { effectiveStatus, rosterGlyph, type RosterGlyph } from '../lib/presence'
import { StatusGlyph } from '../lib/StatusGlyph'
import { useThreadSession } from '../thread/thread-engine'

const sameName = (a: string, b: string): boolean => a.trim().toLowerCase() === b.trim().toLowerCase()

export const childNamed = (sessions: readonly Session[], parentId: string, name: string): Session | undefined =>
  sessions.find((x) => x.parentId === parentId && sameName(x.title, name))

function sessionGlyph(s: State, session: Session): RosterGlyph {
  const status = effectiveStatus(sessionStatus(s, session.id) ?? session.status, s.tasks[session.id])
  return rosterGlyph(status, s.unseen[session.id] ?? false, s.offline[session.id] ?? false)
}

export function PlanSession({ name }: { name: string }) {
  const sid = useThreadSession()
  const child = useStore((s) => childNamed(s.sessions, sid, name))
  const glyph = useStore((s) => (child ? sessionGlyph(s, child) : undefined))
  const openSession = useStore((s) => s.openSession)
  if (!child) return <span className="pl-sess">{name}</span>
  const tip = `Open ${name}`
  return (
    <button
      type="button"
      className="pl-sess open"
      aria-label={tip}
      data-tip={tip}
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => void openSession(child.id)}
    >
      {glyph && <StatusGlyph glyph={glyph} />}
      {name}
    </button>
  )
}
