// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { terminalCwd } from '../../terminal/terminal-cwd'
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
      const cwd = terminalCwd(ctx.sessionStore, sessionId)
      if (!cwd) return { unavailable: true, reason: 'session-not-found' } as const
      return ctx.terminalManager.open(sessionId, cwd, opts?.cols ?? 80, opts?.rows ?? 24)
    },
    closeTerminal: (terminalId: string) => ctx.terminalManager.close(terminalId),
    listTerminals: (sessionId: string) => ctx.terminalManager.list(sessionId),
    renameTerminal: (terminalId: string, name: string) => ctx.terminalManager.rename(terminalId, name),
    attachTerminal: (terminalId: string) => ctx.terminalManager.attach(terminalId),
    terminalSnapshot: (terminalId: string) => ctx.terminalManager.snapshot(terminalId),
    terminalCommand: (terminalId: string) => ctx.terminalManager.foregroundCommand(terminalId)
  }
}
