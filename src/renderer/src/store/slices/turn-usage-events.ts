// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { fillPercent } from '@shared/context-fill'
import { advertisedWindow } from '../context-window'
import type { EventHandlers } from './kit'

export const usageEvents: EventHandlers<'tokens' | 'usage'> = {
  'tokens': (set, _get, e) => {
    const sid = e.sessionId
    set((s) => {
      const meta = s.runMeta[sid]
      return meta ? { runMeta: { ...s.runMeta, [sid]: { ...meta, tokens: e.tokens } } } : s
    })
  },

  'usage': (set, _get, e) => {
    const sid = e.sessionId
    set((s) => {
      const prev = s.usage[sid] ?? { contextTokens: 0, contextWindow: 0, costUsd: 0, tokens: 0 }
      const contextTokens = e.contextTokens ?? prev.contextTokens
      const contextWindow = e.contextWindow ?? (prev.contextWindow || advertisedWindow(s, sid))
      const percentage =
        e.percentage ??
        (e.contextTokens !== undefined ? fillPercent(contextTokens, contextWindow) : undefined) ??
        prev.percentage
      return {
        usage: {
          ...s.usage,
          [sid]: {
            contextTokens,
            contextWindow,
            percentage,
            autoCompactAt: e.autoCompactAt ?? prev.autoCompactAt,
            costUsd: e.costUsd ?? prev.costUsd,
            tokens: e.tokens ?? prev.tokens,
            coldWrite: e.coldWriteTokens ?? prev.coldWrite,
            coldWriteAt:
              e.coldWriteTokens === undefined
                ? prev.coldWriteAt
                : e.coldWriteTokens
                  ? Date.now()
                  : undefined
          }
        }
      }
    })
  }
}
