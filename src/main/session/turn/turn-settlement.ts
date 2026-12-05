// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export type Settlement = 'continue' | 'corpse-adopt' | 'settle'

export interface SettlementCtx {
  prompt: string
  autoContinued: boolean
  adoptPending?: boolean | undefined
}

export function decideSettlement(
  ctx: SettlementCtx | undefined,
  result: { needsContinue: boolean; deliberatelyEnded: boolean }
): Settlement {
  if (result.needsContinue && ctx && !ctx.autoContinued) return 'continue'
  if (ctx?.adoptPending && !result.deliberatelyEnded && ctx.prompt !== '/compact') return 'corpse-adopt'
  return 'settle'
}
