// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { CHANNELS, type TimelinePush } from '@shared/protocol'
import type { HandlerContext, HandlersFor } from '../handler-context'

export function timeMachineHandlers(
  ctx: HandlerContext
): HandlersFor<
  | 'enterTimeMachine'
  | 'leaveTimeMachine'
  | 'readTimelinePointDiff'
  | 'requestPointGloss'
> {
  return {
    enterTimeMachine: (sessionId: string, sender?: Electron.WebContents) => {
      if (!sender || sender.isDestroyed()) return
      const snap = ctx.manager.timeline.snapshot(sessionId)
      if (!snap) return
      ctx.timelineConsumers.register(sender, sessionId)
      const payload: TimelinePush = {
        kind: 'snapshot',
        sessionId,
        projectName: snap.projectName,
        points: snap.points
      }
      sender.send(CHANNELS.timeline, payload)
    },
    leaveTimeMachine: (_sessionId: string, sender?: Electron.WebContents) => {
      if (sender) ctx.timelineConsumers.unregister(sender)
    },
    readTimelinePointDiff: (sessionId: string, pointId: string) => ctx.manager.timeline.pointDiff(sessionId, pointId),
    requestPointGloss: (sessionId: string, pointId: string) => ctx.manager.timeline.requestGloss(sessionId, pointId)
  }
}
