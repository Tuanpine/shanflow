// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { codexThreadId, isCodexAgentSessionId } from '@shared/codex'
import type { HandlerContext, HandlersFor } from '../handler-context'

type RemoteSyncCommand =
  | 'startRemoteSync'
  | 'stopRemoteSync'
  | 'getRemoteSyncStatus'
  | 'startCodexPairing'
  | 'endCodexPairing'
  | 'revokeCodexRemoteDevice'
  | 'watchCodexSession'

export function remoteSyncHandlers(ctx: HandlerContext): HandlersFor<RemoteSyncCommand> {
  return {
    startRemoteSync: (sessionId) => ctx.remoteSync.start(sessionId),
    stopRemoteSync: (sessionId) => ctx.remoteSync.stop(sessionId),
    getRemoteSyncStatus: (sessionId) => ctx.remoteSync.status(sessionId),
    startCodexPairing: () => ctx.codexEngine.remote.pairing(),
    endCodexPairing: () => ctx.codexEngine.remote.endPairing(),
    revokeCodexRemoteDevice: (deviceId) => ctx.codexEngine.remote.revoke(deviceId),
    watchCodexSession: async (sessionId) => watchCodexThread(ctx, sessionId)
  }
}

function watchCodexThread(ctx: Pick<HandlerContext, 'sessionStore' | 'codexEngine'>, sessionId: string): void {
  const agentSessionId = ctx.sessionStore.getSession(sessionId)?.agentSessionId
  if (isCodexAgentSessionId(agentSessionId)) ctx.codexEngine.remote.watch(codexThreadId(agentSessionId!))
}
