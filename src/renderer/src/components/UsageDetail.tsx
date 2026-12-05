// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useStore, formatTokens, relTime, cacheHitPct } from '../store'
import { sessionStatus } from '../store/session-status'
import type { UsageCaps, UsageFilters, UsageProjectRollup, UsageSessionRow } from '@shared/protocol'
import { FilterMenu, WINDOW_LABEL } from './insights/filters'
import { FactDot, Facts } from './lib/FactDot'

function SessionRow({ row, caps }: { row: UsageSessionRow; caps: UsageCaps }): React.JSX.Element {
  const status = useStore((s) => (row.sessionId ? sessionStatus(s, row.sessionId) : undefined))
  const dot =
    status === 'running'
      ? 'run'
      : status === 'awaiting-permission' || status === 'awaiting-input' || status === 'stopped'
        ? 'wait'
        : status === 'error'
          ? 'error'
          : 'idle'
  const recency = row.archived ? `closed · ${relTime(row.lastActiveAt)} ago` : `${relTime(row.lastActiveAt)} ago`
  return (
    <div className={`dt-row${row.archived ? ' muted' : ''}`}>
      <span className="c-name">
        <span className={`s-dot ${dot}`} />
        <span className="c-sess">
          <span className="c-sess-t">{row.title}</span>
          <span className="c-sess-sub">
            <Facts text={recency} />
          </span>
        </span>
      </span>
      <span className="c-num">{formatTokens(row.tokens)}</span>
      {caps.cacheReads && <span className="c-num c-cache">{cacheHitPct(row.cacheReadInputTokens, row.totalInputTokens)}</span>}
      {caps.compactions && <span className="c-num c-comp">{row.compactions}</span>}
      <span className="c-num c-model">{row.lastModel ?? '—'}</span>
    </div>
  )
}

function ProjectUsage({ project, caps }: { project: UsageProjectRollup; caps: UsageCaps }): React.JSX.Element {
  const tableClass = `dtable usage-table${caps.cacheReads ? '' : ' no-cache'}${caps.compactions ? '' : ' no-comp'}`
  return (
    <>
      <div className="metrics">
        <div className="metric">
          <div className="m-label">
            Total tokens
            <span
              className="m-help"
              data-tip="Every billed token across this project’s sessions in the window — input, output, and cache. The core usage signal."
            >
              i
            </span>
          </div>
          <div className="m-value">{formatTokens(project.tokens)}</div>
          <div className="m-sub">
            across <b>{project.sessions}</b> sessions
            <FactDot />
            <b>{project.sessionsActive}</b> active
            <FactDot />
            <b>{project.sessions - project.sessionsActive}</b> closed
          </div>
        </div>

        <div className="metric">
          <div className="m-label">
            Sessions
            <span className="m-help" data-tip="Every session this project has had with usage in the window — open and closed.">
              i
            </span>
          </div>
          <div className="m-value">{project.sessions}</div>
          <div className="m-sub">
            <b>{project.sessionsActive}</b> active
            <FactDot />
            <b>{project.sessions - project.sessionsActive}</b> closed
          </div>
        </div>

        {caps.cacheReads && (
          <div className="metric">
            <div className="m-label">
              Cache hit
              <span
                className="m-help"
                data-tip="Share of input tokens served from the prompt cache (cache reads ÷ all input tokens), token-weighted across this project’s sessions. Token-derived, so always available. Higher = cheaper and faster."
              >
                i
              </span>
            </div>
            <div className="m-value">{cacheHitPct(project.cacheReadInputTokens, project.totalInputTokens)}</div>
            <div className="m-sub">input served from cache</div>
          </div>
        )}

        {caps.compactions && (
          <div className="metric">
            <div className="m-label">
              Compactions
              <span
                className="m-help"
                data-tip="How often this project’s sessions hit context (auto-compaction) in the window — the secondary context story alongside token spend."
              >
                i
              </span>
            </div>
            <div className="m-value">{project.compactions}</div>
            <div className="m-sub">the secondary context stat</div>
          </div>
        )}
      </div>

      <section className="dash-sec">
        <div className="sec-h">
          <span className="sec-t">By session</span>
          <span className="sec-note">
            Every session this project has had
            <FactDot />
            closed ones included
            <FactDot />
            sorted by tokens
          </span>
        </div>
        <div className={tableClass}>
          <div className="dt-head">
            <span className="c-name">Session</span>
            <span className="c-num">Tokens</span>
            {caps.cacheReads && <span className="c-num c-cache">Cache hit</span>}
            {caps.compactions && <span className="c-num c-comp">Compactions</span>}
            <span className="c-num c-model">Last model</span>
          </div>
          {project.rows.map((row) => (
            <SessionRow key={row.agentSessionId} row={row} caps={caps} />
          ))}
          <div className="dt-foot">
            <span className="c-name">{project.rows.length} sessions</span>
            <span className="c-num">{formatTokens(project.tokens)}</span>
            {caps.cacheReads && (
              <span className="c-num c-cache">{cacheHitPct(project.cacheReadInputTokens, project.totalInputTokens)}</span>
            )}
            {caps.compactions && <span className="c-num c-comp">{project.compactions}</span>}
            <span className="c-num c-model" />
          </div>
        </div>
        <p className="dash-foot">
          <b>Tokens</b> are billed tokens (input, output, and cache).{' '}
          {caps.cacheReads && (
            <>
              <b>Cache hit</b> is the share of input tokens served from cache (token-weighted; higher = cheaper/faster).{' '}
            </>
          )}
          {caps.compactions && (
            <>
              <b>Compactions</b> are the secondary context stat.{' '}
            </>
          )}
          <b>Closed</b> sessions are included — that’s the point of the rollup.
        </p>
      </section>
    </>
  )
}

export function UsageDetail(): React.JSX.Element {
  const projectId = useStore((s) => s.usageProjectId)
  const stats = useStore((s) => s.usageStats)
  const loading = useStore((s) => s.usageStatsLoading)
  const filters = useStore((s) => s.usageFilters)
  const load = useStore((s) => s.loadUsageStats)
  const openDashboard = useStore((s) => s.openDashboard)

  const project = stats?.byProject.find((p) => p.projectId === projectId)
  const windows: NonNullable<UsageFilters['window']>[] = ['1d', '7d', '30d', 'all']

  return (
    <div className="dash-view">
      <div className="dash usage-detail">
        <nav className="crumbs" aria-label="Breadcrumb">
          <button className="crumb" onClick={openDashboard}>
            Insights
          </button>
          <svg className="crumb-sep" fill="none" stroke="currentColor" strokeWidth={2.2} viewBox="0 0 24 24">
            <path d="m9 6 6 6-6 6" />
          </svg>
          <span className="crumb-cur">{project?.projectName ?? '…'}</span>
        </nav>

        <div className="dash-head">
          <div>
            <h1>{project?.projectName ?? 'Usage'}</h1>
            <p className="dash-lead">
              Token usage across <b>every</b> session in this project, including ones you’ve already
              closed.{stats?.caps.compactions !== false && ' Compaction is shown per session as a secondary stat.'}
            </p>
          </div>
          <span className="dash-gen" data-tip="Recomputed on open">
            <span className="gen-dot" />
            {loading ? 'Updating…' : 'Updated just now'}
          </span>
        </div>

        <div className="dash-filters">
          <FilterMenu
            title="By turn date"
            icon={
              <svg fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <circle cx="12" cy="12" r="9" />
                <path d="M12 7v5l3 2" />
              </svg>
            }
            current={WINDOW_LABEL[filters.window ?? 'all']}
            heading="Time window"
            headingSub="by turn date"
            options={windows.map((k) => ({
              key: k,
              label: WINDOW_LABEL[k],
              active: (filters.window ?? 'all') === k
            }))}
            onPick={(k) => void load({ window: k as UsageFilters['window'] })}
          />
          <div className="spacer" />
          {project && (
            <span className="df-pop">
              {project.sessions} sessions
              <FactDot />
              {formatTokens(project.tokens)} tokens
            </span>
          )}
        </div>

        {stats && project ? (
          <ProjectUsage project={project} caps={stats.caps} />
        ) : (
          <p className="dash-empty">
            {loading ? 'Computing…' : 'No token usage for this project in this window.'}
          </p>
        )}
      </div>
    </div>
  )
}
