// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { app } from 'electron'
import { CLAUDE_SIGN_IN_TERMINAL, type QuitProcess } from '@shared/protocol'
import type { HandlerContext, HandlersFor } from '../handler-context'

export function quitHandlers(ctx: HandlerContext): HandlersFor<'confirmQuit' | 'quitProcesses'> {
  return {
    confirmQuit: async (action: 'quit' | 'compact-then-quit') => {
      if (action === 'compact-then-quit') await ctx.manager.engine.compactLargeSessions()
      ctx.quit.confirm()
      app.quit()
    },
    quitProcesses: () => quitProcesses(ctx)
  }
}

async function quitProcesses(ctx: Pick<HandlerContext, 'terminalManager' | 'smartRuns'>): Promise<QuitProcess[]> {
  const shells = await ctx.terminalManager.busyShells()
  const signIns = shells.filter((t) => t.owner === CLAUDE_SIGN_IN_TERMINAL)
  const terminals = shells
    .filter((t) => t.owner !== CLAUDE_SIGN_IN_TERMINAL)
    .map((t): QuitProcess => ({ kind: 'terminal', terminalId: t.terminalId, sessionId: t.owner, name: t.name, command: t.command }))
  return [...terminals, ...ctx.smartRuns.liveProcesses(), ...signIns.map((): QuitProcess => ({ kind: 'sign-in', engine: 'claude' }))]
}
