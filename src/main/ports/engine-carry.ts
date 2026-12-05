// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { HistoryPage } from '@shared/protocol'
import type { AsideForkParams } from './aside-fork'

export interface CarrySource {
  agentSessionId: string
  cwd: string
  anchor?: string | undefined
}

export interface CarriedConversation {
  agentSessionId: string
  turns: number
  summary: boolean
  omitted: number
}

export type CarrySeedParams = Omit<AsideForkParams, 'resume' | 'resumeAt'> & {
  agentSessionId: string
}

export interface EngineCarry {
  toCodex(source: CarrySource): Promise<CarriedConversation | undefined>
  toClaude(history: HistoryPage, anchor: string | undefined, seed: CarrySeedParams): Promise<CarriedConversation | undefined>
}
