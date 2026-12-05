// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { McpCapabilities, McpRoster, McpServerFull, McpServerView } from '@shared/protocol'
import { CONFIG_FACT, MARK, STATE_TEXT, UNTIL_QUIT, connectorsActHere, type McpMark } from './mcp-list-copy'
import type { RowLocal } from './useMcpRoster'

export const undecided = (s: Pick<McpServerFull, 'approval'>): boolean => !!s.approval && s.approval.state !== 'approved'

export type Freshness = McpRoster['freshness']

export interface RowFace {
  mark: McpMark | 'unread'
  text: string
  bad: boolean
}

const rowState = (row: McpServerView, l: RowLocal) => l.state ?? row.state

export function rowFace(row: McpServerView, l: RowLocal, freshness: Freshness): RowFace {
  const state = rowState(row, l)
  if (l.signing || l.testing) return { mark: 'start', text: l.signing ? 'Signing in…' : 'Testing…', bad: false }
  if (freshness === 'config-only' && !CONFIG_FACT.has(state) && !l.state) return { mark: 'unread', text: 'Not checked', bad: false }
  const tools = l.tools ?? row.tools.length
  const text =
    row.approvedBy === 'until-quit' && (state === 'connected' || state === 'not-running')
      ? UNTIL_QUIT
      : state === 'connected' && tools > 0
        ? `${STATE_TEXT.connected} · ${tools} tool${tools === 1 ? '' : 's'}`
        : STATE_TEXT[state]
  return { mark: MARK[state], text, bad: state === 'failed' }
}

export const isOn = (row: McpServerView, l: RowLocal): boolean => rowState(row, l) !== 'disabled'

export const undecidedRow = (row: McpServerView): boolean => row.state === 'pending-approval' || row.state === 'rejected'

export const signsInHere = (row: McpServerView, kind: McpCapabilities['connectorKind']): boolean =>
  row.signIn === 'oauth' || (row.signIn === 'connector' && connectorsActHere(kind))

export const readOnlyRow = (row: McpServerView, kind: McpCapabilities['connectorKind']): boolean =>
  row.source === 'plugin' || row.source === 'managed' || (row.source === 'connector' && !connectorsActHere(kind))

export const isRemote = (row: McpServerView): boolean => !!row.runs && 'url' in row.runs

export const runsText = (row: McpServerView): string | undefined =>
  row.runs && ('url' in row.runs ? row.runs.url : [row.runs.command, ...(row.runs.args ?? [])].join(' '))

export const rowPlugin = (row: McpServerView): string | undefined => row.plugin ?? pluginOf(row).plugin

export function pluginOf(row: McpServerView): { plugin?: string; name: string } {
  const parts = row.name.split(':')
  return parts[0] === 'plugin' && parts.length >= 3 ? { plugin: parts[1]!, name: parts.slice(2).join(':') } : { name: row.name }
}
