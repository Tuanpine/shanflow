// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ActionCard, SentMark } from '@shared/protocol'
import {
  DELETE_SCHEDULE_TOOL,
  LIST_SCHEDULES_TOOL,
  READ_REPLY_TOOL,
  SAVE_SCHEDULE_TOOL,
  START_SESSION_TOOL,
  WRAP_UP_TOOL,
  isSessionSend,
  isWrapUp
} from '@shared/tool-kind'
import { CODEX_BUS_SERVER } from '../../app-mcp-names'
import { sentOnTrust, sentRelation } from '../../message-card'
import { cardDetail, label, resultLabel, summarize } from '../../tool-format'
import { isRecord } from '../approval-facts'
import type { ItemCompletion } from '../cards'
import type { ThreadItem } from '../server/protocol/v2/ThreadItem'

type McpItem = Extract<ThreadItem, { type: 'mcpToolCall' }>

const BUS_SERVERS: ReadonlySet<string> = new Set([CODEX_BUS_SERVER])

export const isBusSend = (item: McpItem): boolean => BUS_SERVERS.has(item.server) && isSessionSend(item.tool)

const CLAUDE_NAMES: ReadonlyMap<string, string> = new Map([
  ['start_session', START_SESSION_TOOL],
  ['list_schedules', LIST_SCHEDULES_TOOL],
  ['save_schedule', SAVE_SCHEDULE_TOOL],
  ['delete_schedule', DELETE_SCHEDULE_TOOL],
  ['wrap_up', WRAP_UP_TOOL],
  ['read_session_reply', READ_REPLY_TOOL]
])

export const mcpToolName = (item: McpItem): string =>
  (BUS_SERVERS.has(item.server) && CLAUDE_NAMES.get(item.tool)) || item.tool

const argsOf = (item: McpItem): Record<string, unknown> => (isRecord(item.arguments) ? item.arguments : {})

export function busCard(item: McpItem): ActionCard {
  const input = argsOf(item)
  const { tool } = item
  return { id: item.id, kind: 'message', name: label(tool), tool, subtitle: summarize(tool, input), ...cardDetail(tool, input), destructive: false, status: 'running' }
}

export const isBusWrapUp = (item: McpItem): boolean => isWrapUp(mcpToolName(item))

export function wrapUpCard(item: McpItem): ActionCard {
  const card = { id: item.id, kind: 'other' as const, name: label(WRAP_UP_TOOL), tool: WRAP_UP_TOOL, subtitle: '' }
  return { ...card, ...cardDetail(WRAP_UP_TOOL, argsOf(item)), destructive: false, status: 'running' }
}

export function busCompletion(item: McpItem, text: string): ItemCompletion {
  const body = argsOf(item).message
  const base = { actionId: item.id, output: typeof body === 'string' ? body : '' }
  if (item.status === 'inProgress') return { ...base, status: 'running' }
  if (item.status !== 'completed') return { ...base, status: 'error', resultLabel: 'not sent' }
  const outcome = resultLabel('message', text)
  return { ...base, status: 'done', resultLabel: outcome, ...(outcome === 'not sent' ? {} : { sent: sentMark(text) }) }
}

function sentMark(text: string): SentMark {
  const relation = sentRelation(text)
  return relation ? { relation } : sentOnTrust(text) ? { trusted: true } : {}
}
