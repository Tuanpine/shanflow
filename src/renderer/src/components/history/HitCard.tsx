// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ReactNode } from 'react'
import type { SearchHit, Session, SessionStatus } from '@shared/protocol'
import { sessionEngine } from '@shared/codex'
import { relTime } from '../../store'
import { EngineMark } from '../engines/EngineMark'
import { dotClass } from '../lib/presence'

export type NavRow = { sessionId: string; anchor?: number; ordinal?: number }

const PASSAGES_FOLDED = 2

export const sessionFact = (project: string | undefined, s: Session): string =>
  [project, s.archived && 'archived', relTime(s.lastActiveAt)].filter(Boolean).join(' · ')

export const visiblePassages = (hit: SearchHit, isOpen: boolean) =>
  isOpen ? hit.passages : hit.passages.slice(0, PASSAGES_FOLDED)

function highlight(text: string, q: string): ReactNode[] {
  const lower = text.toLowerCase()
  const needle = q.toLowerCase()
  const out: ReactNode[] = []
  let i = 0
  for (;;) {
    const at = lower.indexOf(needle, i)
    if (at < 0) {
      out.push(text.slice(i))
      return out
    }
    if (at > i) out.push(text.slice(i, at))
    out.push(<mark key={at}>{text.slice(at, at + q.length)}</mark>)
    i = at + q.length
  }
}

export function HitCard({
  hit,
  session,
  project,
  status,
  isOpen,
  marked,
  selKey,
  q,
  onOpen,
  onOpenFirst,
  onExpand
}: {
  hit: SearchHit
  session: Session
  project: string | undefined
  status: SessionStatus
  isOpen: boolean
  marked: boolean
  selKey: string | null
  q: string
  onOpen: (row: NavRow) => void
  onOpenFirst: () => void
  onExpand: () => void
}) {
  const visible = visiblePassages(hit, isOpen)
  const folded = hit.matches - PASSAGES_FOLDED
  return (
    <div className={`hit${session.archived ? ' archived' : ''}`}>
      <button className="hit-top" onClick={onOpenFirst}>
        <span className={`s-dot ${dotClass(status)}`} />
        <b>{session.title}</b>
        {marked && <EngineMark engine={sessionEngine(session)} className="h-eng" />}
        <span className="fact">{sessionFact(project, session)}</span>
      </button>
      {visible.map((p, i) => (
        <button
          key={p.anchor}
          className={`passage${selKey === `${session.id}:${p.anchor}` ? ' sel' : ''}`}
          onClick={() => onOpen({ sessionId: session.id, anchor: p.anchor, ordinal: i })}
        >
          <span className="who">{p.who === 'you' ? 'You' : 'Agent'}</span>
          {highlight(p.snippet, q)}
        </button>
      ))}
      {!isOpen && folded > 0 && (
        <button className="more" onClick={onExpand}>
          {folded} more match{folded === 1 ? '' : 'es'}
        </button>
      )}
      {isOpen && hit.matches > hit.passages.length && (
        <div className="more-note">…{hit.matches - hit.passages.length} more in the thread</div>
      )}
    </div>
  )
}
