// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect } from 'react'
import { useStore } from '../../store'

export function usePendingReviewIntents(
  openOnFile: (path: string, change?: number) => void
): void {
  const pendingOpen = useStore((s) => s.pendingReviewOpen)
  useEffect(() => {
    if (pendingOpen == null) return
    if (typeof pendingOpen === 'object') openOnFile(pendingOpen.file, pendingOpen.change)
    useStore.setState({ pendingReviewOpen: null })
  }, [pendingOpen, openOnFile])
}
