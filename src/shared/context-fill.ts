// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export function fillPercent(tokens: number, window: number): number | undefined {
  return window > 0 ? Math.min(100, Math.round((100 * tokens) / window)) : undefined
}

export interface ContextFill {
  contextTokens?: number
  contextWindow?: number
  percentage?: number
}

export function contextFill(tokens: number, window: number): ContextFill {
  const percentage = tokens > 0 ? fillPercent(tokens, window) : undefined
  return {
    ...(tokens > 0 && { contextTokens: tokens }),
    ...(window > 0 && { contextWindow: window }),
    ...(percentage !== undefined && { percentage })
  }
}
