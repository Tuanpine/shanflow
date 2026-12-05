// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { z } from 'zod'
import { browserTool, never } from './context'
import { DESCRIPTION, PARAM, TITLE } from './descriptions'
import { TAB_ID } from './page-tools'

const MAX_CODE = 20_000

export const javascriptTool = browserTool({
  name: 'javascript_tool',
  description: DESCRIPTION.javascript_tool,
  shape: {
    text: z.string().min(1).max(MAX_CODE).describe(PARAM.script),
    tabId: TAB_ID
  },
  annotations: { title: TITLE.javascript_tool, openWorldHint: false },
  planSafe: never,
  run: async (ctx, input, agent) => ({ text: await agent.script(ctx, input.tabId, input.text) })
})
