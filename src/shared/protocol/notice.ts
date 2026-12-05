// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export type FailureKind = 'auth' | 'billing' | 'overload' | 'context' | 'refusal' | 'model' | 'engine' | 'other'

export interface TurnFailure {
  kind: 'failed'
  failure: FailureKind
  message: string
  planLimit?: true
}

export type TurnNotice = TurnFailure | { kind: 'stopped' }
