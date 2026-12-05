// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { z } from 'zod'
import { always, browserTool, never } from './context'
import { DESCRIPTION, PARAM, TITLE } from './descriptions'
import { TAB_ID } from './page-tools'

const MAX_CHARS = 40_000
const TREE_DEPTH = 15

const maxChars = z.number().int().min(1).optional().describe(PARAM.maxChars)
const charsOf = (asked: number | undefined): number => Math.min(asked ?? MAX_CHARS, MAX_CHARS)

export const readPage = browserTool({
  name: 'read_page',
  description: DESCRIPTION.read_page,
  shape: {
    tabId: TAB_ID,
    filter: z.enum(['interactive', 'all']).optional().describe(PARAM.filter),
    depth: z.number().int().min(1).max(30).optional().describe(PARAM.depth),
    ref_id: z.string().optional().describe(PARAM.refId),
    max_chars: maxChars
  },
  annotations: { title: TITLE.read_page, readOnlyHint: true, openWorldHint: false },
  planSafe: always,
  run: async (ctx, input, agent) => ({
    text: await agent.read(ctx, input.tabId, {
      filter: input.filter ?? 'all',
      depth: input.depth ?? TREE_DEPTH,
      refId: input.ref_id,
      maxChars: charsOf(input.max_chars)
    })
  })
})

export const find = browserTool({
  name: 'find',
  description: DESCRIPTION.find,
  shape: { query: z.string().describe(PARAM.query), tabId: TAB_ID },
  annotations: { title: TITLE.find, readOnlyHint: true, openWorldHint: false },
  planSafe: always,
  run: async (ctx, input, agent) => ({ text: await agent.find(ctx, input.tabId, input.query) })
})

export const getPageText = browserTool({
  name: 'get_page_text',
  description: DESCRIPTION.get_page_text,
  shape: { tabId: TAB_ID, max_chars: maxChars },
  annotations: { title: TITLE.get_page_text, readOnlyHint: true, openWorldHint: false },
  planSafe: always,
  run: async (ctx, input, agent) => ({ text: await agent.text(ctx, input.tabId, charsOf(input.max_chars)) })
})

export const formInput = browserTool({
  name: 'form_input',
  description: DESCRIPTION.form_input,
  shape: {
    ref: z.string().describe(PARAM.fieldRef),
    value: z.union([z.string(), z.boolean(), z.number()]).describe(PARAM.value),
    tabId: TAB_ID
  },
  annotations: { title: TITLE.form_input, openWorldHint: false },
  planSafe: never,
  run: async (ctx, input, agent) => ({ text: await agent.fill(ctx, input.tabId, input.ref, input.value) })
})
