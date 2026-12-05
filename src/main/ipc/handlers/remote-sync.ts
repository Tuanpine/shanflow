// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { HandlerContext, HandlersFor } from '../handler-context'

export function remoteSyncHandlers(
  ctx: HandlerContext
): HandlersFor<'startRemoteSync' | 'stopRemoteSync' | 'getRemoteSyncStatus'> {
  return {
    startRemoteSync: (sessionId) => ctx.remoteSync.start(sessionId),
    stopRemoteSync: (sessionId) => ctx.remoteSync.stop(sessionId),
    getRemoteSyncStatus: (sessionId) => ctx.remoteSync.status(sessionId)
  }
}
