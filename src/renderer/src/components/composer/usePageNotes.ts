// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useStore } from '../../store'

export function usePageNotes(newSession: boolean): number {
  return useStore((s) => (newSession || !s.activeId ? 0 : (s.browserMarks[s.activeId]?.length ?? 0)))
}
