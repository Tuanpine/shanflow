// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { z } from 'zod'
import { BROWSER_VIEWPORTS, type BrowserViewport } from '@shared/protocol'
import { browserError } from '../errors'
import { always, browserTool, type ToolInput } from './context'
import { DESCRIPTION, PARAM, TITLE } from './descriptions'
import { TAB_ID } from './page-tools'

const shape = {
  tabId: TAB_ID,
  preset: z.enum(['mobile', 'tablet', 'desktop', 'fit']).optional().describe(PARAM.preset),
  width: z.number().int().min(320).max(1920).optional().describe(PARAM.width),
  height: z.number().int().min(320).max(1200).optional().describe(PARAM.height)
}

function viewportOf(input: ToolInput<typeof shape>): BrowserViewport | null {
  const { preset, width, height } = input
  if (width !== undefined) return height === undefined ? { width } : { width, height }
  if (height !== undefined) throw browserError.badInput('height needs a width; give both, or a preset.')
  return preset === undefined || preset === 'fit' ? null : { ...BROWSER_VIEWPORTS[preset], preset }
}

export const resizeWindow = browserTool({
  name: 'resize_window',
  description: DESCRIPTION.resize_window,
  shape,
  annotations: { title: TITLE.resize_window, openWorldHint: false },
  planSafe: always,
  run: async (ctx, input, agent) => ({ text: await agent.resize(ctx, input.tabId, viewportOf(input)) })
})
