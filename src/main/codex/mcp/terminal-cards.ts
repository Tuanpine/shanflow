// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ActionCard } from '@shared/protocol'
import { TERMINAL_SERVER } from '../../app-mcp-names'
import { cardDetail, classify, label, summarize } from '../../tool-format'
import { isRecord } from '../approval-facts'
import type { ThreadItem } from '../server/protocol/v2/ThreadItem'

type McpItem = Extract<ThreadItem, { type: 'mcpToolCall' }>

export const isTerminalCall = (item: McpItem): boolean => item.server === TERMINAL_SERVER

export function terminalCard(item: McpItem): ActionCard {
  const tool = `mcp__${TERMINAL_SERVER}__${item.tool}`
  const input = isRecord(item.arguments) ? item.arguments : {}
  return {
    id: item.id,
    kind: classify(tool),
    name: label(tool),
    tool,
    subtitle: summarize(tool, input),
    ...cardDetail(tool, input),
    destructive: false,
    status: 'running'
  }
}
