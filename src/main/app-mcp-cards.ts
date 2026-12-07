// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ActionCard, ActionStatus, SentMark } from '@shared/protocol'
import {
  DELETE_SCHEDULE_TOOL,
  LIST_SCHEDULES_TOOL,
  READ_REPLY_TOOL,
  REPORT_CODE_REVIEW_TOOL,
  SAVE_SCHEDULE_TOOL,
  START_SESSION_TOOL,
  WRAP_UP_TOOL,
  isCodeReview,
  isSessionSend,
  isWrapUp
} from '@shared/tool-kind'
import { BROWSER_SERVER, CODEX_BUS_SERVER, COMPUTER_SERVER, OWN_BUS_SERVER, TERMINAL_SERVER } from './app-mcp-names'
import { sentOnTrust, sentRelation } from './message-card'
import { cardDetail, classify, label, resultLabel, summarize } from './tool-format'

export interface AppMcpCall {
  id: string
  server: string
  tool: string
  args: Record<string, unknown>
  status: 'running' | 'completed' | 'failed'
}

export interface AppMcpCompletion {
  actionId: string
  status: ActionStatus
  output: string
  resultLabel?: string | undefined
  sent?: SentMark | undefined
}

const BUS_SERVERS: ReadonlySet<string> = new Set([CODEX_BUS_SERVER, OWN_BUS_SERVER])
const BROWSER_SERVERS: ReadonlySet<string> = new Set([BROWSER_SERVER])

export const isBusSend = (call: Pick<AppMcpCall, 'server' | 'tool'>): boolean => BUS_SERVERS.has(call.server) && isSessionSend(call.tool)

const CLAUDE_NAMES: ReadonlyMap<string, string> = new Map([
  ['start_session', START_SESSION_TOOL],
  ['list_schedules', LIST_SCHEDULES_TOOL],
  ['save_schedule', SAVE_SCHEDULE_TOOL],
  ['delete_schedule', DELETE_SCHEDULE_TOOL],
  ['wrap_up', WRAP_UP_TOOL],
  ['read_session_reply', READ_REPLY_TOOL],
  ['report_code_review', REPORT_CODE_REVIEW_TOOL]
])

export const appToolName = (call: Pick<AppMcpCall, 'server' | 'tool'>): string =>
  (BUS_SERVERS.has(call.server) && CLAUDE_NAMES.get(call.tool)) || call.tool

export function busCard({ id, tool, args }: AppMcpCall): ActionCard {
  return { id, kind: 'message', name: label(tool), tool, subtitle: summarize(tool, args), ...cardDetail(tool, args), destructive: false, status: 'running' }
}

export const isBusWrapUp = (call: Pick<AppMcpCall, 'server' | 'tool'>): boolean => isWrapUp(appToolName(call))

export const isBusCodeReview = (call: Pick<AppMcpCall, 'server' | 'tool'>): boolean => isCodeReview(appToolName(call))

export const wrapUpCard = (call: AppMcpCall): ActionCard => formCard(call, WRAP_UP_TOOL)

export const codeReviewCard = (call: AppMcpCall): ActionCard => formCard(call, REPORT_CODE_REVIEW_TOOL)

function formCard({ id, args }: AppMcpCall, tool: string): ActionCard {
  const card = { id, kind: 'other' as const, name: label(tool), tool, subtitle: '' }
  return { ...card, ...cardDetail(tool, args), destructive: false, status: 'running' }
}

export function busCompletion(call: AppMcpCall, text: string): AppMcpCompletion {
  const body = call.args.message
  const base = { actionId: call.id, output: typeof body === 'string' ? body : '' }
  if (call.status === 'running') return { ...base, status: 'running' }
  if (call.status !== 'completed') return { ...base, status: 'error', resultLabel: 'not sent' }
  const outcome = resultLabel('message', text)
  return { ...base, status: 'done', resultLabel: outcome, ...(outcome === 'not sent' ? {} : { sent: sentMark(text) }) }
}

function sentMark(text: string): SentMark {
  const relation = sentRelation(text)
  return relation ? { relation } : sentOnTrust(text) ? { trusted: true } : {}
}

export const isBrowserCall = (call: Pick<AppMcpCall, 'server'>): boolean => BROWSER_SERVERS.has(call.server)

export const isTerminalCall = (call: Pick<AppMcpCall, 'server'>): boolean => call.server === TERMINAL_SERVER

export const browserCard = (call: AppMcpCall): ActionCard => claudeNamedCard(call, BROWSER_SERVER)

export const terminalCard = (call: AppMcpCall): ActionCard => claudeNamedCard(call, TERMINAL_SERVER)

export const isComputerCall = (call: Pick<AppMcpCall, 'server'>): boolean => call.server === COMPUTER_SERVER

export const computerCard = (call: AppMcpCall): ActionCard => claudeNamedCard(call, COMPUTER_SERVER)

function claudeNamedCard({ id, tool: name, args }: AppMcpCall, server: string): ActionCard {
  const tool = `mcp__${server}__${name}`
  return { id, kind: classify(tool), name: label(tool), tool, subtitle: summarize(tool, args), ...cardDetail(tool, args), destructive: false, status: 'running' }
}
