// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { z } from 'zod'
import { always, browserTool } from './context'
import { DESCRIPTION, PARAM, TITLE } from './descriptions'
import { TAB_ID } from './page-tools'

const DEFAULT_LIMIT = 100

const LIMIT = z.number().int().min(1).max(500).optional().describe(PARAM.limit)

export const readConsoleMessages = browserTool({
  name: 'read_console_messages',
  description: DESCRIPTION.read_console_messages,
  shape: {
    tabId: TAB_ID,
    onlyErrors: z.boolean().optional().describe(PARAM.onlyErrors),
    pattern: z.string().optional().describe(PARAM.pattern),
    limit: LIMIT
  },
  annotations: { title: TITLE.read_console_messages, readOnlyHint: true, openWorldHint: false },
  planSafe: always,
  run: async (ctx, input, agent) => ({
    text: await agent.console(ctx, input.tabId, {
      onlyErrors: input.onlyErrors ?? false,
      pattern: input.pattern,
      limit: input.limit ?? DEFAULT_LIMIT
    })
  })
})

export const readNetworkRequests = browserTool({
  name: 'read_network_requests',
  description: DESCRIPTION.read_network_requests,
  shape: {
    tabId: TAB_ID,
    urlPattern: z.string().optional().describe(PARAM.urlPattern),
    requestId: z.string().optional().describe(PARAM.requestId),
    limit: LIMIT
  },
  annotations: { title: TITLE.read_network_requests, readOnlyHint: true, openWorldHint: false },
  planSafe: always,
  run: async (ctx, input, agent) => ({
    text: await agent.requests(ctx, input.tabId, {
      urlPattern: input.urlPattern,
      requestId: input.requestId,
      limit: input.limit ?? DEFAULT_LIMIT
    })
  })
})
