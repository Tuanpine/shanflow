// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { execFile, type ExecFileOptions } from 'child_process'
import { stat } from 'fs/promises'
import { pathToFileURL } from 'node:url'
import { shell } from 'electron'
import { underAllowedRoot } from '../../allowed-root'
import { logger } from '../../platform/logger'
import { KeepAwake } from '../../platform/keep-awake'
import type { HandlerContext, HandlersFor } from '../handler-context'

const rlog = logger('renderer')

interface TerminalExecSpec {
  cmd: string
  args: string[]
  options?: ExecFileOptions
}

export function terminalExecSpec(platform: NodeJS.Platform, path: string): TerminalExecSpec {
  if (platform === 'darwin') return { cmd: 'open', args: ['-a', 'Terminal', path] }
  if (platform === 'win32') {
    return { cmd: 'cmd', args: ['/c', 'start', '', 'cmd', '/K'], options: { cwd: path } }
  }
  return { cmd: 'x-terminal-emulator', args: [`--working-directory=${path}`] }
}

export function osHandlers(
  ctx: HandlerContext
): HandlersFor<'openInEditor' | 'showInFinder' | 'showInTerminal' | 'openInBrowser' | 'getAccount' | 'setKeepAwake'> {
  const keepAwake = new KeepAwake()
  return {
    openInEditor: async (path: string) => {
      if (!underAllowedRoot(path, ctx.projectStore.listProjects().map((p) => p.path))) return
      await shell.openPath(path)
    },
    showInFinder: async (path: string) => {
      if (!underAllowedRoot(path, ctx.projectStore.listProjects().map((p) => p.path))) return
      const st = await stat(path).catch(() => null)
      if (st?.isFile()) shell.showItemInFolder(path)
      else await shell.openPath(path)
    },
    showInTerminal: async (path: string) => {
      if (!underAllowedRoot(path, ctx.projectStore.listProjects().map((p) => p.path))) return
      const { cmd, args, options } = terminalExecSpec(process.platform, path)
      await new Promise<void>((res) => {
        execFile(cmd, args, options ?? {}, (err) => {
          if (err) rlog.warn(`showInTerminal failed (${cmd}): ${err.message}`)
          res()
        })
      })
    },
    openInBrowser: async (path: string) => {
      if (!underAllowedRoot(path, ctx.projectStore.listProjects().map((p) => p.path))) return
      await shell.openExternal(pathToFileURL(path).href)
    },
    getAccount: () => ctx.detectAccount(),
    setKeepAwake: async (on: boolean) => keepAwake.set(on)
  }
}
