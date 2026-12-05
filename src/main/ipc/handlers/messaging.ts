// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { HandlerContext, HandlersFor } from '../handler-context'

export function messagingHandlers(
  ctx: HandlerContext
): HandlersFor<
  | 'answerDisambiguation'
  | 'answerSendConfirm'
  | 'retractSend'
  | 'setSendTrust'
  | 'deliverInbound'
  | 'declineInbound'
  | 'setQueuePaused'
  | 'removeQueued'
  | 'sendQueuedNow'
  | 'reorderQueue'
  | 'markRead'
  | 'getChatHistory'
  | 'listConversations'
> {
  return {
    answerDisambiguation: (requestId: string, targetSessionId: string | null) =>
      ctx.manager.gates.answerDisambiguation(requestId, targetSessionId),
    answerSendConfirm: (requestId: string, send: boolean, trust?: boolean, editedBody?: string) =>
      ctx.manager.gates.answerSendConfirm(requestId, send, trust, editedBody),
    retractSend: (sendId: string) => ctx.manager.messages.retractSend(sendId),
    setSendTrust: (sessionId: string, all: boolean, targets: string[]) =>
      ctx.manager.gates.setSendTrust(sessionId, all, targets),
    deliverInbound: (sessionId: string, sendId: string) => ctx.manager.messages.deliverInbound(sessionId, sendId),
    declineInbound: (sessionId: string, sendId: string) => ctx.manager.messages.declineInbound(sessionId, sendId),
    setQueuePaused: (sessionId: string, paused: boolean) => ctx.manager.messages.setQueuePaused(sessionId, paused),
    removeQueued: (sessionId: string, clientMsgId: string) => ctx.manager.messages.removeQueued(sessionId, clientMsgId),
    sendQueuedNow: (sessionId: string, clientMsgId: string) => ctx.manager.messages.sendQueuedNow(sessionId, clientMsgId),
    reorderQueue: (sessionId: string, orderedIds: string[]) => ctx.manager.messages.reorderQueue(sessionId, orderedIds),
    markRead: (sessionId: string, peerId?: string) => ctx.manager.messages.markRead(sessionId, peerId),
    getChatHistory: (sessionId: string, peerId: string) => ctx.manager.messages.getChatHistory(sessionId, peerId),
    listConversations: (sessionId: string) => ctx.manager.messages.listConversations(sessionId)
  }
}
