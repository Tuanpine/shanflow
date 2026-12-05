// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentEngine, UsageStats } from '@shared/protocol'
import { formatTokens, cacheHitPct } from '../../store'
import { CostFigure } from './cost'
import { RowMark } from './EngineSeg'
import { FactDot } from '../lib/FactDot'

const TOP_N = 5

interface RankedSession {
  engine: AgentEngine
  agentSessionId: string
  title: string
  projectId: string
  projectName: string
  tokens: number
  cacheReadInputTokens: number
  totalInputTokens: number
}

function rankSessions(stats: UsageStats): RankedSession[] {
  const rows: RankedSession[] = []
  for (const p of stats.byProject) {
    for (const r of p.rows) {
      rows.push({
        engine: r.engine,
        agentSessionId: r.agentSessionId,
        title: r.title,
        projectId: p.projectId,
        projectName: p.projectName,
        tokens: r.tokens,
        cacheReadInputTokens: r.cacheReadInputTokens,
        totalInputTokens: r.totalInputTokens
      })
    }
  }
  return rows.sort((a, b) => b.tokens - a.tokens).slice(0, TOP_N)
}

export function TopSessionsCard({
  stats,
  marks,
  onOpen
}: {
  stats: UsageStats
  marks: boolean
  onOpen: (projectId: string) => void
}): React.JSX.Element {
  const ranked = rankSessions(stats)
  const top = ranked[0]?.tokens ?? 1
  return (
    <div className="card">
      <div className="card-top">
        <span className="lbl">Top sessions</span>
        <span
          className="info-i"
          data-tip="Heaviest sessions by total tokens — open and closed alike. A row opens the project’s Usage detail."
        >
          i
        </span>
      </div>
      <div className="trank">
        {ranked.map((row, i) => (
          <button
            key={row.agentSessionId}
            className="trank-row"
            data-tip="Open Usage detail"
            onClick={() => onOpen(row.projectId)}
          >
            <span className="rk">{i + 1}</span>
            <span className="who2">
              <b>{row.title}</b>
              <span>{row.projectName}</span>
            </span>
            {marks && <RowMark engine={row.engine} />}
            <div className="hbar sig">
              <i style={{ width: `${Math.max(2, Math.round((row.tokens / top) * 100))}%` }} />
            </div>
            <span className="rt2">
              <b>{formatTokens(row.tokens)}</b>
              {stats.caps.cacheReads && (
                <>
                  <FactDot />
                  {cacheHitPct(row.cacheReadInputTokens, row.totalInputTokens)}
                </>
              )}
            </span>
            <span className="go">↗</span>
          </button>
        ))}
      </div>
    </div>
  )
}

export function ByProjectCard({
  stats,
  onOpen
}: {
  stats: UsageStats
  onOpen: (projectId: string) => void
}): React.JSX.Element {
  return (
    <div className="card">
      <div className="card-top">
        <span className="lbl">By project</span>
      </div>
      <table className="table projects">
        <thead>
          <tr>
            <th>Project</th>
            <th className="num">Sessions</th>
            <th className="num">Turns</th>
            <th className="num">Tokens</th>
            <th className="num">Cost</th>
          </tr>
        </thead>
        <tbody>
          {stats.byProject.map((p) => (
            <tr key={p.projectId} data-tip={`Open ${p.projectName}'s sessions`} onClick={() => onOpen(p.projectId)}>
              <td>
                {}
                <button className="proj-link">{p.projectName}</button>
              </td>
              <td className="num">{p.sessions}</td>
              <td className="num">{p.turns}</td>
              <td className="num">{formatTokens(p.tokens)}</td>
              <td className="num">
                <CostFigure usd={p.cost.usd} unpriced={p.cost.unpriced} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
