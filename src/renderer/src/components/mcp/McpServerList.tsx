// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useState } from 'react'
import { isCodexSession } from '@shared/codex'
import type { AgentEngine, McpRoster, McpServerView } from '@shared/protocol'
import { useStore } from '../../store'
import { Plus } from '../icons'
import { Dot, FactGap } from '../lib/FactDot'
import {
  CODEX_INTRO,
  BROWSE_CHATGPT_APPS,
  CONNECTORS,
  CONNECTORS_FOOT,
  CONNECTORS_OFF,
  GROUPS,
  PROJECT_FILE,
  REACH,
  checkedAgo,
  connectorsAbsentWhy,
  connectorsActHere,
  everywhereReach,
  type ConnectorKind,
  type McpGroup
} from './mcp-list-copy'
import { McpServerRow } from './McpServerRow'
import { McpMoveNotice } from './McpMoveNotice'
import type { Freshness } from './McpServerState'
import { useMcpRoster, type McpRosterState } from './useMcpRoster'

function FreshLine({ roster, sessionTitle }: { roster: McpRosterState; sessionTitle: string | undefined }) {
  const freshness = roster.roster?.freshness
  const again = (label: string) => (
    <button type="button" className="mcp-again" disabled={roster.reading} onClick={() => void roster.read()}>
      {roster.reading ? 'Checking…' : label}
    </button>
  )
  return (
    <div className={`mcp-fresh ${freshness ?? ''}`}>
      {freshness !== 'config-only' && <span className="fm" />}
      {freshness === 'live' && (
        <span>
          Live, from <b>{sessionTitle ?? 'this session'}</b>
        </span>
      )}
      {freshness === 'roster-handle' && (
        <>
          <span>
            Checked {checkedAgo(roster.readAt, Date.now())}, without a session
            <FactGap />
            <Dot />{' '}
          </span>
          {again('Check again')}
        </>
      )}
      {freshness === 'config-only' && (
        <>
          <span>From your config files only. Nothing has checked these servers.</span>
          {again('Check now')}
        </>
      )}
    </div>
  )
}

function Intro({ engine }: { engine: AgentEngine }) {
  if (engine === 'codex') return <p className="mcp-intro">{CODEX_INTRO}</p>
  return (
    <p className="mcp-intro">
      Model Context Protocol servers give Claude extra tools and data sources. Define them here; which servers each{' '}
      <b>agent</b> may use is set separately, per role.
    </p>
  )
}

function Reach({ everywhere }: { everywhere: string | undefined }) {
  return (
    <p className="mcp-reach">
      {everywhere ?? (
        <>
          {REACH} <code>claude</code> here follows it too.
        </>
      )}
    </p>
  )
}

function ConnectorsNote({
  kind,
  why,
  rows,
  onAppSettings
}: {
  kind: ConnectorKind
  why: McpRoster['connectors']
  rows: number
  onAppSettings: () => void
}) {
  const link = (label: string) => (
    <button type="button" className="mcp-lnk" onClick={onAppSettings}>
      {label}
    </button>
  )
  if (why === 'off')
    return (
      <p className="mcp-grp-empty">
        {CONNECTORS_OFF} {link('Turn on in App settings')}
      </p>
    )
  if (why) return <p className="mcp-grp-empty">{connectorsAbsentWhy(kind, why)}</p>
  if (connectorsActHere(kind))
    return (
      <p className="mcp-grp-foot">
        <a className="mcp-lnk" href={BROWSE_CHATGPT_APPS.url} target="_blank" rel="noreferrer">
          {BROWSE_CHATGPT_APPS.label}
        </a>
      </p>
    )
  return rows ? (
    <p className="mcp-grp-foot">
      {CONNECTORS_FOOT} {link('turn them off in App settings')}.
    </p>
  ) : null
}

const groupsOf = (kind: ConnectorKind | null): McpGroup[] =>
  kind ? [...GROUPS, { source: 'connector', title: CONNECTORS[kind].title }] : GROUPS

const hidesEmpty = (source: McpGroup['source'], why: McpRoster['connectors'], kind: ConnectorKind | null): boolean =>
  source !== 'project' && !why && !(source === 'connector' && connectorsActHere(kind))

function chromeOf(read: McpRoster | null, codexSession: boolean) {
  const engine: AgentEngine = read?.engine ?? (codexSession ? 'codex' : 'claude')
  const claudeUnread = !read && engine === 'claude'
  return {
    engine,
    canAdd: read ? read.capabilities.addServer : claudeUnread,
    moveNotice: read ? read.capabilities.disableTiers.includes('project') : claudeUnread,
    reach: !!read || claudeUnread
  }
}

function AddFoot({ onAdd, onBrowse }: { onAdd: () => void; onBrowse: () => void }) {
  return (
    <div className="mcp-list-foot">
      <button className="btn primary mcp-browse" onClick={onBrowse}>
        <svg fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
          <circle cx="11" cy="11" r="7" />
          <path d="m21 21-4.3-4.3" />
        </svg>
        Browse catalog
      </button>
      <button className="btn mcp-add" onClick={onAdd}>
        <Plus />
        Add manually
      </button>
    </div>
  )
}

export function McpServerList({
  projectId,
  sessionId,
  focus,
  onAdd,
  onBrowse,
  onEdit,
  onAppSettings
}: {
  projectId: string
  sessionId?: string | undefined
  focus?: string | undefined
  onAdd: () => void
  onBrowse: () => void
  onEdit: (row: McpServerView) => void
  onAppSettings: () => void
}) {
  const roster = useMcpRoster(projectId, sessionId)
  const sessionTitle = useStore((s) => s.sessions.find((x) => x.id === sessionId)?.title)
  const codexSession = useStore((s) => {
    const session = s.sessions.find((x) => x.id === sessionId)
    return !!session && isCodexSession(session)
  })
  const [focused, setFocused] = useState<string | undefined>(focus)
  const read = roster.roster

  useEffect(() => {
    if (!read || !focused) return
    document.querySelector(`.mcp-row[data-name="${CSS.escape(focused)}"]`)?.scrollIntoView({ block: 'center' })
    const t = setTimeout(() => setFocused(undefined), 1600)
    return () => clearTimeout(t)
  }, [read])

  const freshness: Freshness = read?.freshness ?? 'config-only'
  const servers = (read?.servers ?? []).filter((s) => s.source !== 'agent')
  const kind = read?.capabilities.connectorKind ?? null
  const chrome = chromeOf(read, codexSession)

  const group = ({ source, title, gloss }: McpGroup, shown: McpRoster) => {
    const rows = servers.filter((s) => s.source === source)
    const connectors = source === 'connector' ? shown.connectors : undefined
    if (rows.length === 0 && hidesEmpty(source, connectors, kind)) return null
    return (
      <section className="mcp-group" key={source}>
        <div className="mcp-grp-h">
          <b>{title}</b>
          {gloss && (
            <span>
              {gloss}
              {source === 'project' && (
                <>
                  {' '}
                  <code>{PROJECT_FILE[shown.engine]}</code>
                </>
              )}
            </span>
          )}
        </div>
        {source === 'project' && rows.length === 0 && <p className="mcp-grp-empty">No project servers yet.</p>}
        {rows.length > 0 && (
          <ul className="mcp-rows">
            {rows.map((row) => (
              <McpServerRow
                key={`${row.engineSource}:${row.name}`}
                row={row}
                l={roster.rowLocal(row)}
                read={shown}
                roster={roster}
                onEdit={onEdit}
                focused={row.name === focused}
              />
            ))}
          </ul>
        )}
        {source === 'connector' && kind && (
          <ConnectorsNote kind={kind} why={connectors} rows={rows.length} onAppSettings={onAppSettings} />
        )}
      </section>
    )
  }

  return (
    <div className={`mcp-list fresh-${freshness}`}>
      {chrome.moveNotice && <McpMoveNotice projectId={projectId} />}
      <Intro engine={chrome.engine} />
      {read && <FreshLine roster={roster} sessionTitle={sessionTitle} />}
      {chrome.reach && <Reach everywhere={read ? everywhereReach(read) : undefined} />}
      {!read && <div className="mcp-cat-empty">{roster.readFailed ? 'Couldn’t read the MCP servers.' : 'Reading servers…'}</div>}
      {read && groupsOf(kind).map((g) => group(g, read))}
      {chrome.canAdd && <AddFoot onAdd={onAdd} onBrowse={onBrowse} />}
    </div>
  )
}
