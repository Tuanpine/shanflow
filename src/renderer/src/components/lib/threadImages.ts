// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useStore } from '../../store'
import { resolveActive } from '../../store/slices/glance'
import { openFileFromEvent } from './openFile'

export const threadImages = {
  open: openFileFromEvent,
  resolve: (path: string): string => resolveActive(useStore.getState(), path)
}
