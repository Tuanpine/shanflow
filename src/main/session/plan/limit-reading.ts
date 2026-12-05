// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentEngine, NearLimitWarning } from '@shared/protocol'

export interface LimitReading {
  windowId: string
  label?: string | undefined
  modelLabel?: string | undefined
  usedPercent: number
  resetsAt?: string | undefined
  pastLimit: NearLimitWarning['pastLimit']
  readAt?: number | undefined
}

export interface LimitReadingBatch {
  engine: AgentEngine
  plan?: string | undefined
  readings: LimitReading[]
}

export type HeadroomPolicy = (engine: AgentEngine, plan: string | undefined) => number

export interface PlanWall {
  engine: AgentEngine
  windowIds: string[] | 'unresolved'
  resetsAt?: number | undefined
  unwarned?: LimitReading[] | undefined
}

export function limitWarning(engine: AgentEngine, r: LimitReading): NearLimitWarning {
  return {
    windowId: r.windowId,
    ...(r.label !== undefined ? { label: r.label } : {}),
    ...(r.modelLabel !== undefined ? { modelLabel: r.modelLabel } : {}),
    used: r.usedPercent,
    resetsAt: r.resetsAt ?? '',
    pastLimit: r.pastLimit,
    ...(r.readAt !== undefined ? { readAt: r.readAt } : {}),
    engine
  }
}
