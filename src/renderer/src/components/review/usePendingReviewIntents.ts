// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect } from 'react'
import { useStore } from '../../store'

export function usePendingReviewIntents(
  activeId: string | null,
  set: {
    setDockOpen: (open: boolean) => void
    openOnFile: (path: string, change?: number) => void
  }
): void {
  const { setDockOpen, openOnFile } = set

  const pendingOpen = useStore((s) => s.pendingReviewOpen)
  useEffect(() => {
    if (pendingOpen == null) return
    if (pendingOpen === 'commit' && activeId) {
      useStore.getState().snapshotCommitBaseline(activeId)
      setDockOpen(true)
      document.querySelector<HTMLElement>('.rw-commit textarea')?.focus()
    } else if (typeof pendingOpen === 'object') openOnFile(pendingOpen.file, pendingOpen.change)
    useStore.setState({ pendingReviewOpen: null })
  }, [pendingOpen, activeId, setDockOpen, openOnFile])
}
