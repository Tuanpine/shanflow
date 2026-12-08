// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { terminalHome } from '../../terminal/terminal-home'
import type { HandlerContext, HandlersFor } from '../handler-context'

export function terminalHandlers(
  ctx: HandlerContext
): HandlersFor<
  | 'openTerminal'
  | 'closeTerminal'
  | 'listTerminals'
  | 'renameTerminal'
  | 'attachTerminal'
  | 'terminalSnapshot'
  | 'terminalCommand'
> {
  return {
    openTerminal: (sessionId: string, opts?: { cols: number; rows: number }) => {
      const home = terminalHome(ctx.sessionStore, sessionId)
      if (!home) return { unavailable: true, reason: 'session-not-found' } as const
      return ctx.terminalManager.open(home, sessionId, opts?.cols ?? 80, opts?.rows ?? 24)
    },
    closeTerminal: (terminalId: string) => ctx.terminalManager.close(terminalId),
    listTerminals: (projectId: string) => ctx.terminalManager.list(projectId),
    renameTerminal: (terminalId: string, name: string) => ctx.terminalManager.rename(terminalId, name),
    attachTerminal: (terminalId: string) => ctx.terminalManager.attach(terminalId),
    terminalSnapshot: (terminalId: string) => ctx.terminalManager.snapshot(terminalId),
    terminalCommand: (terminalId: string) => ctx.terminalManager.foregroundCommand(terminalId)
  }
}
