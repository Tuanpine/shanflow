// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { SteerTraits } from '@shared/protocol'
import type { SteerControl } from './ports'

export function steerTraits(steering: SteerControl): SteerTraits {
  return { lands: steering.lands, withdrawable: steering.withdraw !== undefined }
}
