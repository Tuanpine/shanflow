// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { WorkedSections } from '@shared/protocol'

const OLD_KEY = 'cc:turnFoldOpen'

export function carryFoldDefault(storage: Pick<Storage, 'getItem' | 'removeItem'>): WorkedSections | undefined {
  const old = storage.getItem(OLD_KEY)
  if (old === null) return undefined
  storage.removeItem(OLD_KEY)
  return old === '1' ? 'expanded' : 'collapsed'
}
