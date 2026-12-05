// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { DiagramCheck } from '../ports/diagram-validator'

export interface CheckRequest {
  id: number
  code: string
}

export interface CheckResponse {
  id: number
  result: DiagramCheck
}
