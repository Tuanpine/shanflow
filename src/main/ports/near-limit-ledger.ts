// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { NearLimitWarning } from '@shared/protocol'

export interface PlanAccount {
  plan?: 'pro' | 'max' | 'team' | 'enterprise' | undefined
  extraUsage?: boolean | undefined
  readAt?: number | undefined
}

export interface NearLimitWarned {
  warning: NearLimitWarning
  at: number
  answered?: true
}

export interface NearLimitLedger {
  list(): readonly NearLimitWarned[]
  save(entries: readonly NearLimitWarned[]): void
}
