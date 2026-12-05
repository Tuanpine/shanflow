// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { writeFile } from 'fs/promises'
import { join } from 'path'
import { app, dialog } from 'electron'
import { ENGINE_NAME, sessionEngine } from '@shared/codex'
import { historyMarkdown } from '../../history/history-markdown'
import { resolveDirInput, withDir, withoutDir } from '../../session/session-dirs'
import type { HandlerContext, HandlersFor } from '../handler-context'

const safeName = (title: string): string => title.replace(/[\\/:*?"<>|]/g, '-').trim() || 'session'

export function sessionToolHandlers(
  ctx: HandlerContext
): HandlersFor<'addSessionDir' | 'removeSessionDir' | 'pickFolder' | 'exportSession' | 'listOutputStyles' | 'readSkillDoctor'> {
  const setDirs = (sessionId: string, dirs: string[]): string[] => {
    const { extraDirs: _, ...session } = ctx.sessionStore.getSession(sessionId)!
    ctx.sessionStore.upsertSession(dirs.length ? { ...session, extraDirs: dirs } : session)
    return dirs
  }
  const pickDir = async (): Promise<string | null> => {
    const r = await dialog.showOpenDialog(ctx.getMainWindow()!, { properties: ['openDirectory'], title: 'Add a folder' })
    return r.canceled || !r.filePaths[0] ? null : resolveDirInput(r.filePaths[0])
  }
  return {
    addSessionDir: async (sessionId: string, path?: string) => {
      const dir = (path ? resolveDirInput(path) : null) ?? (await pickDir())
      return dir ? setDirs(sessionId, withDir(ctx.sessionStore.getSession(sessionId)!.extraDirs, dir)) : null
    },
    removeSessionDir: (sessionId: string, dir: string) =>
      setDirs(sessionId, withoutDir(ctx.sessionStore.getSession(sessionId)!.extraDirs, dir)),
    pickFolder: pickDir,
    exportSession: async (sessionId: string) => {
      const session = ctx.sessionStore.getSession(sessionId)
      if (!session) return null
      const page = await ctx.manager.reads.getHistory(sessionId, { all: true })
      const r = await dialog.showSaveDialog(ctx.getMainWindow()!, {
        defaultPath: join(app.getPath('documents'), `${safeName(session.title)}.md`),
        filters: [{ name: 'Markdown', extensions: ['md'] }]
      })
      if (r.canceled || !r.filePath) return null
      await writeFile(r.filePath, historyMarkdown(session.title, ENGINE_NAME[sessionEngine(session)], page))
      return r.filePath
    },
    listOutputStyles: (sessionId: string) => ctx.manager.composerReads.listOutputStyles(sessionId),
    readSkillDoctor: (sessionId: string | null) => ctx.manager.composerReads.readSkillDoctor(sessionId)
  }
}
