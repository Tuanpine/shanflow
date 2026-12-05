// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { InAppPlacement } from '@shared/protocol'
import type { PlacementMode } from '../lib/placement/mode'

export type ReaderPlacement = InAppPlacement

export const REVIEW_RUNGS: PlacementMode[] = ['float', 'dock', 'full', 'window']

export const CHANGES_LIST = { min: 200, max: 400, opening: 280 } as const
