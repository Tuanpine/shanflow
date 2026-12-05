// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { z } from 'zod'
import type { AgentPage } from '../../ports'
import { always, browserTool, never } from './context'
import { DESCRIPTION, PARAM, TITLE } from './descriptions'
import { notAllowedYet, titled } from './footer'

export const TAB_ID = z.string().optional().describe(PARAM.tabId)

function opened(page: AgentPage): string {
  const hidden = notAllowedYet(page)
  if (hidden !== undefined) return `Opened ${page.id} at ${hidden}.`
  return page.url ? `Opened ${titled(page)} at ${page.url}.` : `Opened ${page.id}, a blank page.`
}

function arrived(page: AgentPage): string {
  const hidden = notAllowedYet(page)
  if (hidden !== undefined) return `${page.id} is at ${hidden}.`
  return `${page.id} is at ${page.url}${page.title ? ` ("${page.title}")` : ''}.`
}

export const previewStart = browserTool({
  name: 'preview_start',
  description: DESCRIPTION.preview_start,
  shape: { url: z.string().describe(PARAM.url) },
  annotations: { title: TITLE.preview_start, openWorldHint: false },
  planSafe: always,
  run: async (ctx, input, agent) => ({
    text: opened(await agent.open(ctx, input.url, { foreground: true, reuse: true }))
  })
})

export const navigate = browserTool({
  name: 'navigate',
  description: DESCRIPTION.navigate,
  shape: { url: z.string().describe(PARAM.navigateUrl), tabId: TAB_ID },
  annotations: { title: TITLE.navigate, openWorldHint: false },
  planSafe: always,
  run: async (ctx, input, agent) => ({ text: arrived(await agent.navigate(ctx, input.tabId, input.url)) })
})

export const tabsContext = browserTool({
  name: 'tabs_context',
  description: DESCRIPTION.tabs_context,
  shape: {},
  annotations: { title: TITLE.tabs_context, readOnlyHint: true, openWorldHint: false },
  planSafe: always,
  run: async () => ({ text: '' })
})

export const tabsCreate = browserTool({
  name: 'tabs_create',
  description: DESCRIPTION.tabs_create,
  shape: {
    url: z.string().optional().describe(PARAM.createUrl),
    foreground: z.boolean().optional().describe(PARAM.foreground)
  },
  annotations: { title: TITLE.tabs_create, openWorldHint: false },
  planSafe: always,
  run: async (ctx, input, agent) => ({
    text: opened(await agent.open(ctx, input.url, { foreground: input.foreground ?? false, reuse: false }))
  })
})

export const tabsSelect = browserTool({
  name: 'tabs_select',
  description: DESCRIPTION.tabs_select,
  shape: { tabId: z.string().describe(PARAM.selectTabId) },
  annotations: { title: TITLE.tabs_select, openWorldHint: false },
  planSafe: always,
  run: async (ctx, input, agent) => ({ text: `${agent.select(ctx, input.tabId).id} is the current page.` })
})

export const tabsClose = browserTool({
  name: 'tabs_close',
  description: DESCRIPTION.tabs_close,
  shape: { tabId: z.string().describe(PARAM.closeTabId) },
  annotations: { title: TITLE.tabs_close, openWorldHint: false },
  planSafe: never,
  run: async (ctx, input, agent) => {
    agent.close(ctx, input.tabId)
    return { text: `Closed ${input.tabId}.` }
  }
})
