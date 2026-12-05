// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useState } from 'react'
import type { McpServerInfo } from '@shared/protocol'
import type { PluginsTarget } from '../../store/slices/plugins'
import { PluginSource } from '../plugins/PluginSource'
import { FactDot } from '../lib/FactDot'
import type { McpHealth, SessionMcp, SessionServer } from './useSessionMcp'
import { CapCard, CapFoot, CapRow, CapSearch, FIRST_TURN_NOTE, matches, useCapCard, type CapDetail } from './CapList'

const HEALTH_TIP: Record<McpHealth, string> = {
  ok: 'Connected',
  fail: 'Failed',
  auth: 'Needs auth',
  pending: 'Connects on send',
  next: 'Starts next turn',
  checking: 'Checking'
}

export const HEALTH_LINE: Record<McpHealth, string> = {
  ok: 'Connected',
  fail: 'Failed to start',
  auth: 'Needs authentication',
  pending: 'Connects on your next send',
  next: 'Added after this session started. It starts with the next turn.',
  checking: 'Checking…'
}

export function McpCount({ mcp }: { mcp: Pick<SessionMcp, 'on' | 'failed'> }) {
  return (
    <>
      {mcp.on} on
      {mcp.failed > 0 && (
        <>
          <FactDot />
          <span className="bad">{mcp.failed} failed</span>
        </>
      )}
    </>
  )
}

const TOOLS_SHOWN = 6

export function toolsGloss(names: string[] | undefined): string | undefined {
  if (!names?.length) return undefined
  const more = names.length - TOOLS_SHOWN
  const list = names.slice(0, TOOLS_SHOWN).join(', ') + (more > 0 ? `, +${more} more` : '')
  return `${names.length} tool${names.length === 1 ? '' : 's'} — ${list}`
}

const NOT_APPROVED = {
  pending: { word: 'waiting', mark: 'wait', title: 'Approve or reject', line: 'Waiting for approval' },
  rejected: { word: 'rejected', mark: 'rej', title: 'Approve', line: 'Rejected' }
} as const
type NotApproved = (typeof NOT_APPROVED)[keyof typeof NOT_APPROVED]

function notApproved(s: McpServerInfo): NotApproved | undefined {
  const state = s.approval?.state
  return state === 'pending' || state === 'rejected' ? NOT_APPROVED[state] : undefined
}

export const shortName = (s: SessionServer): string => (s.plugin ? s.name.slice(`plugin:${s.plugin}:`.length) : s.name)

export function detailOf(s: SessionServer, mcp: SessionMcp, onPlugin: (target: PluginsTarget) => void): CapDetail {
  const health = mcp.health(s)
  const reason = health === 'fail' ? mcp.reason(s) : undefined
  const live = !health ? 'Off' : reason ? `Failed to start — ${reason}` : HEALTH_LINE[health]
  return {
    name: shortName(s),
    kind: 'MCP server',
    desc: s.description ?? toolsGloss(mcp.tools(s)),
    status: {
      line: notApproved(s)?.line ?? (s.projectDisabled ? 'Off in this project' : live),
      fail: health === 'fail' || health === 'auth'
    },
    src: s.plugin ? <PluginSource engine="claude" focus={s.plugin} onOpen={onPlugin} /> : s.scope === 'user' ? '~/.claude.json' : '.mcp.json'
  }
}

export function Health({ health }: { health: McpHealth | undefined }) {
  return (
    <>
      {health === 'fail' && <span className="st-word">failed</span>}
      {health === 'auth' && <span className="st-word">needs auth</span>}
      {health === 'next' && (
        <span className="st-word next">next turn</span>
      )}
      <span className="st" data-st={health} data-tip={health && HEALTH_TIP[health]} />
    </>
  )
}

type Peek = (row: HTMLElement) => void

function ServerRow({ s, mcp, onPeek }: { s: SessionServer; mcp: SessionMcp; onPeek: Peek }) {
  if (s.projectDisabled)
    return (
      <CapRow on={false} disabled name={s.name} prov="off in this project" onPeek={onPeek}>
        <Health health={undefined} />
      </CapRow>
    )
  const on = !mcp.off.has(s.name)
  return (
    <CapRow
      on={on}
      name={shortName(s)}
      prov={s.plugin ? 'plugin' : s.scope === 'project' ? 'project' : undefined}
      onToggle={() => mcp.toggle(s.name)}
      onPeek={onPeek}
    >
      {on && !s.plugin && !mcp.atStart && (
        <button
          type="button"
          className="cap-test"
          aria-label={`Test connection to ${s.name}`}
          disabled={mcp.testing === s.name}
          onClick={() => mcp.testConnection(s)}
        >
          {mcp.testing === s.name ? 'Testing…' : 'Test'}
        </button>
      )}
      {}
      {!mcp.atStart && <Health health={mcp.health(s)} />}
    </CapRow>
  )
}

function NotApprovedRow({ name, na, onPeek, onOpen }: { name: string; na: NotApproved; onPeek: Peek; onOpen: () => void }) {
  return (
    <div className="cap-row na" onMouseEnter={(e) => onPeek(e.currentTarget)}>
      <button
        type="button"
        className="cap-hit"
        data-tip={na.title}
        onClick={onOpen}
        onFocus={(e) => onPeek(e.currentTarget.parentElement!)}
      >
        <span className={`cap-mk ${na.mark}`} aria-hidden="true" />
        <b>{name}</b>
        <span className="prov">{na.word}</span>
        <span className="cap-go" aria-hidden="true">
          ↗
        </span>
      </button>
    </div>
  )
}

export function McpPanel({ mcp, onManage, onPlugin }: { mcp: SessionMcp; onManage: (focus?: string) => void; onPlugin(target: PluginsTarget): void }) {
  const [query, setQuery] = useState('')
  const card = useCapCard()
  const { peek, show, hide } = card
  const shown = mcp.servers.filter((s) => matches(query, s.name, s.description))
  const held = shown.flatMap((s) => {
    const na = notApproved(s)
    return na ? [{ name: s.name, na }] : []
  })
  const rows = shown.filter((s) => !notApproved(s))
  const peekedServer = mcp.servers.find((s) => s.name === peek?.key)
  const peeked = peekedServer && detailOf(peekedServer, mcp, onPlugin)
  const listed = rows.filter((s) => !s.projectDisabled).map((s) => s.name)
  const enable = listed.some((n) => mcp.off.has(n))
  return (
    <div className="pill-dropdown add-panel cmenu-mcp" role="group" aria-label="MCP servers">
      <div className="cap-head">
        <span className="cap-title">MCP servers</span>
        <span className="cap-cnt">
          <McpCount mcp={mcp} />
        </span>
        {listed.length > 0 && (
          <button
            type="button"
            className="cap-all"
            onClick={() => mcp.setMany(listed, enable)}
          >
            {enable ? 'Enable all' : 'Disable all'}
          </button>
        )}
      </div>
      <CapSearch value={query} placeholder="Filter servers…" label="Filter MCP servers" onChange={setQuery} />
      <div className="cap-list" onMouseLeave={hide}>
        {rows.map((s) => (
          <ServerRow key={s.name} s={s} mcp={mcp} onPeek={show(s.name)} />
        ))}
        {held.length > 0 && <div className="cap-sub">Not approved</div>}
        {held.map(({ name, na }) => (
          <NotApprovedRow key={name} name={name} na={na} onPeek={show(name)} onOpen={() => onManage(name)} />
        ))}
        {shown.length === 0 && <div className="cap-empty">{mcp.servers.length ? 'No servers match.' : 'No servers configured.'}</div>}
      </div>
      <CapFoot link="All servers ↗" onLink={() => onManage()} {...(mcp.atStart ? { note: FIRST_TURN_NOTE } : {})} />
      {peek && peeked && <CapCard detail={peeked} top={peek.top} card={card} />}
    </div>
  )
}
