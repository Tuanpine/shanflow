// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ActionCard } from '@shared/protocol'
import * as app from '../../app-mcp-cards'
import { isRecord } from '../approval-facts'
import type { ItemCompletion } from '../cards'
import type { ThreadItem } from '../server/protocol/v2/ThreadItem'

export type McpItem = Extract<ThreadItem, { type: 'mcpToolCall' }>

export const appCall = (item: McpItem): app.AppMcpCall => ({
  id: item.id,
  server: item.server,
  tool: item.tool,
  args: isRecord(item.arguments) ? item.arguments : {},
  status: item.status === 'inProgress' ? 'running' : item.status
})

export const isBusSend = (item: McpItem): boolean => app.isBusSend(item)

export const mcpToolName = (item: McpItem): string => app.appToolName(item)

export const busCard = (item: McpItem): ActionCard => app.busCard(appCall(item))

export const isBusWrapUp = (item: McpItem): boolean => app.isBusWrapUp(item)

export const wrapUpCard = (item: McpItem): ActionCard => app.wrapUpCard(appCall(item))

export const isBusCodeReview = (item: McpItem): boolean => app.isBusCodeReview(item)

export const codeReviewCard = (item: McpItem): ActionCard => app.codeReviewCard(appCall(item))

export const busCompletion = (item: McpItem, text: string): ItemCompletion => app.busCompletion(appCall(item), text)
