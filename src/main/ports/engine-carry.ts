// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentEngine } from '@shared/protocol'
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

export interface CarryRequest {
  source: CarrySource & { engine: AgentEngine }
  seed: CarrySeedParams
}

export interface EngineCarry {
  into(target: AgentEngine, req: CarryRequest): Promise<CarriedConversation | undefined>
}
