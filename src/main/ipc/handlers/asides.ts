// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AsideAsk, AsideLookupAnswer, AsideRecord, AsidesApi } from '@shared/protocol'
import type { HandlerContext, HandlersFor } from '../handler-context'

export type AsideCommand = keyof AsidesApi

export function asideHandlers(ctx: HandlerContext): HandlersFor<AsideCommand> {
  const asides = () => ctx.manager.asides
  return {
    askAside: (sessionId: string, ask: AsideAsk) => asides().askAside(sessionId, ask),
    stopAside: async (sessionId: string, askId: string) => asides().stopAside(sessionId, askId),
    answerAsideLookup: async (sessionId: string, lookupId: string, answer: AsideLookupAnswer) =>
      asides().answerLookup(sessionId, lookupId, answer),
    prepareAside: async (sessionId: string) => asides().prepareAside(sessionId),
    releaseAside: async (sessionId: string) => asides().releaseAside(sessionId),
    listAsides: async (sessionId: string) => asides().listAsides(sessionId),
    saveAside: async (sessionId: string, record: AsideRecord) => asides().saveAside(sessionId, record),
    deleteAside: async (sessionId: string, asideId: string) => asides().deleteAside(sessionId, asideId)
  }
}
