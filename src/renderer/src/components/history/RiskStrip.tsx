// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useRef, useState } from 'react'
import type { Session } from '@shared/protocol'
import { useStore } from '../../store'
import { fmtBurn } from '../lib/burn'
import { trace } from '../lib/trace'
import { rosterRows, warmMinLeft, idleSinceLabel } from './risk'
import { FactDot } from '../lib/FactDot'

const log = trace('review')

export function RiskStrip({ sessions }: { sessions: Session[] }) {
  const projects = useStore((s) => s.projects)
  const roster = useStore((s) => s.atRiskRoster)
  const compact = useStore((s) => s.compact)
  const openFromHistory = useStore((s) => s.openFromHistory)

  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 15_000)
    return () => clearInterval(t)
  }, [])

  const sessionsById: Record<string, Session> = {}
  for (const s of sessions) sessionsById[s.id] = s
  const rows = rosterRows(roster, sessionsById, now)

  const lastCount = useRef(-1)
  if (rows.length !== lastCount.current) {
    lastCount.current = rows.length
    log('risk.surfaced', { rows: rows.length })
  }

  if (rows.length === 0) return null

  return (
    <div className="risk-strip" role="region" aria-label="Sessions at risk of a cold re-write">
      <div className="risk-head">
        <svg className="ri" fill="none" stroke="currentColor" strokeWidth="1.9" viewBox="0 0 24 24">
          <path d="M12 2v20M17 7l-5 5-5-5M17 17l-5-5-5 5" />
        </svg>
        <span>
          Will re-write cold on next use
          <FactDot />
          <span className="cnt">{rows.length}</span>
        </span>
        <span className="sub">
          updates as caches expire
          <FactDot />
          compacting while warm shrinks the re-write
        </span>
      </div>
      {rows.map((r) => {
        const session = sessions.find((s) => s.id === r.sessionId)
        if (!session) return null
        const project = projects.find((p) => p.id === session.projectId)
        return (
          <div className="risk-row" key={r.sessionId}>
            <span className="rr-name">{session.title}</span>
            <span className="rr-proj">{project?.name}</span>
            {r.state === 'warm' ? (
              <>
                <span className="rr-meta">
                  <b>{fmtBurn(r.tokens)} tokens</b>
                  <FactDot />
                  warm ~{warmMinLeft(r.warmLeftMs ?? 0)} min left
                </span>
                <button
                  className="rr-act"
                  onClick={() => {
                    log('risk.click', { action: 'compact', state: r.state })
                    compact(r.sessionId)
                  }}
                >
                  Compact now
                </button>
              </>
            ) : (
              <>
                <span className="rr-meta">
                  re-writes <b>{fmtBurn(r.tokens)} tokens</b> cold
                  <FactDot />
                  idle since{' '}
                  {idleSinceLabel(r.idleSince ?? 0)}
                </span>
                <button
                  className="rr-act"
                  onClick={() => {
                    log('risk.click', { action: 'open', state: r.state })
                    openFromHistory(r.sessionId)
                  }}
                >
                  Open
                </button>
              </>
            )}
          </div>
        )
      })}
    </div>
  )
}
