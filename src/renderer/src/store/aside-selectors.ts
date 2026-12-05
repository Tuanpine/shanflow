// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { asideSpent } from '@shared/protocol'
import type { AsideState, State } from './types'

export const asideOpen = (s: State): boolean => s.asidePlacement !== 'dock' && !!s.activeId && !!s.asides[s.activeId]?.open

export const asideTokens = (st: AsideState | undefined): number =>
  st ? st.list.reduce((t, a) => t + asideSpent(a), st.deletedTokens) : 0
