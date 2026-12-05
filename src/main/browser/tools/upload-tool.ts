// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { stat } from 'node:fs/promises'
import { isAbsolute } from 'node:path'
import { z } from 'zod'
import type { AgentPage, AgentPageSet } from '../../ports'
import { pageSource } from '../cdp/page-reader'
import { browserError } from '../errors'
import { browserTool, never } from './context'
import { DESCRIPTION, PARAM, TITLE } from './descriptions'
import { TAB_ID } from './page-tools'

async function mustBeFile(path: string): Promise<void> {
  if (!isAbsolute(path)) throw browserError.badInput(`${path} is not an absolute path.`)
  const s = await stat(path).catch(() => undefined)
  if (!s?.isFile()) throw browserError.badInput(`${path} is not a file.`)
}

const pageOf = (set: AgentPageSet, tabId: string | undefined): AgentPage | null | undefined =>
  tabId === undefined ? set.current : [set.current, ...set.others].find((p) => p?.id === tabId)

export const fileUpload = browserTool({
  name: 'file_upload',
  description: DESCRIPTION.file_upload,
  shape: {
    paths: z.array(z.string()).min(1).describe(PARAM.paths),
    ref: z.string().describe(PARAM.fileRef),
    tabId: TAB_ID
  },
  annotations: { title: TITLE.file_upload, openWorldHint: false },
  planSafe: never,
  run: async (ctx, input, agent) => {
    await Promise.all(input.paths.map(mustBeFile))
    const page = pageOf(agent.pages(ctx.sessionId), input.tabId)
    if (page && !(await ctx.askUpload({ host: pageSource(page.url), paths: input.paths }, ctx.signal))) {
      throw browserError.uploadDeclined()
    }
    return { text: await agent.upload(ctx, input.tabId, input.ref, input.paths) }
  }
})
