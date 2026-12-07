// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { z } from 'zod'
import type { ComputerUse } from '../computer-use'
import { computerTool, type ToolOutput } from './context'
import { DESCRIPTION, PARAM, TITLE } from './descriptions'

export async function screenReply(use: ComputerUse, done: string | undefined, afterAction: boolean): Promise<ToolOutput> {
  const { shot, front } = await use.see(afterAction)
  const facts = `Screen ${shot.width}×${shot.height}; ${front ? `${front.name} is in front` : 'no app is in front'}.`
  return { text: done ? `${done}\n${facts}` : facts, image: { data: shot.data, mimeType: shot.mimeType } }
}

export const requestAccess = computerTool({
  name: 'request_access',
  description: DESCRIPTION.request_access,
  shape: { apps: z.array(z.string().min(1)).min(1).max(10).describe(PARAM.apps) },
  annotations: { title: TITLE.request_access, openWorldHint: false },
  screen: false,
  run: async ({ use, sessionId, signal }, { apps }) => ({ text: await use.requestAccess(sessionId, apps, signal) })
})

export const listApps = computerTool({
  name: 'list_apps',
  description: DESCRIPTION.list_apps,
  shape: {},
  annotations: { title: TITLE.list_apps, readOnlyHint: true, openWorldHint: false },
  screen: false,
  run: async ({ use, sessionId }) => {
    const rows = (await use.apps(sessionId)).map(({ app, allowed }) => `${app.name} (${app.id})${allowed ? ' · allowed' : ''}`)
    return { text: rows.length ? rows.join('\n') : 'No app with a window is running.' }
  }
})

export const openApp = computerTool({
  name: 'open_app',
  description: DESCRIPTION.open_app,
  shape: { app: z.string().min(1).describe(PARAM.app) },
  annotations: { title: TITLE.open_app, openWorldHint: false },
  screen: true,
  run: async ({ use, sessionId }, { app }) => {
    const opened = await use.openApp(sessionId, app)
    return screenReply(use, `Opened ${opened.name}.`, true)
  }
})

export const screenshot = computerTool({
  name: 'screenshot',
  description: DESCRIPTION.screenshot,
  shape: {},
  annotations: { title: TITLE.screenshot, readOnlyHint: true, openWorldHint: false },
  screen: true,
  run: ({ use }) => screenReply(use, undefined, false)
})
