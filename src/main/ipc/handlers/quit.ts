// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { app } from 'electron'
import { AGY_SIGN_IN_TERMINAL, CLAUDE_SIGN_IN_TERMINAL, type QuitProcess, type SignInShell } from '@shared/protocol'
import type { HandlerContext, HandlersFor } from '../handler-context'

export function quitHandlers(ctx: HandlerContext): HandlersFor<'confirmQuit' | 'dismissQuit' | 'quitProcesses'> {
  return {
    confirmQuit: async (action: 'quit' | 'compact-then-quit') => {
      if (action === 'compact-then-quit') await ctx.manager.engine.compactLargeSessions()
      ctx.quit.confirm()
      app.quit()
    },
    dismissQuit: async () => {
      ctx.quit.cancelReopen()
      ctx.updates.quitDismissed()
    },
    quitProcesses: () => quitProcesses(ctx)
  }
}

const SIGN_IN_OWNER: Record<string, SignInShell> = { [CLAUDE_SIGN_IN_TERMINAL]: 'claude', [AGY_SIGN_IN_TERMINAL]: 'antigravity' }

async function quitProcesses(ctx: Pick<HandlerContext, 'terminalManager' | 'smartRuns'>): Promise<QuitProcess[]> {
  const shells = await ctx.terminalManager.busyShells()
  const signIns = shells.map((t) => SIGN_IN_OWNER[t.owner]).filter((e): e is SignInShell => e !== undefined)
  const terminals = shells
    .filter((t) => !SIGN_IN_OWNER[t.owner])
    .map((t): QuitProcess => ({ kind: 'terminal', terminalId: t.terminalId, sessionId: t.owner, name: t.name, command: t.command }))
  return [...terminals, ...ctx.smartRuns.liveProcesses(), ...signIns.map((engine): QuitProcess => ({ kind: 'sign-in', engine }))]
}
