// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { HandlerContext, HandlersFor } from '../handler-context'

export function attachmentHandlers(ctx: HandlerContext): HandlersFor<'stageAttachment' | 'stageAttachmentPath' | 'unstageAttachment'> {
  return {
    stageAttachment: (sessionId: string, name: string, mediaType: string, dataBase64: string) =>
      ctx.staging.stage(sessionId, name, mediaType, dataBase64),
    stageAttachmentPath: (sessionId: string, path: string, mediaType: string) =>
      ctx.staging.stagePath(sessionId, path, mediaType),
    unstageAttachment: (sessionId: string, id: string) => ctx.staging.unstage(sessionId, id)
  }
}
