// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useStore } from '../../store'
import type { HistoryVM } from '../../review/history/historyModel'

export function useStoreHistory(sessionId: string | null): HistoryVM {
  const state = useStore((s) => (s.gitHistory && s.gitHistory.sessionId === sessionId ? s.gitHistory : null))
  const list = useStore((s) => s.listGitHistory)
  const show = useStore((s) => s.showGitCommit)
  return {
    state,
    list: () => {
      if (sessionId) list(sessionId)
    },
    more: useStore((s) => s.loadMoreHistory),
    show: (commit, file) => {
      if (sessionId) show(sessionId, commit, file)
    },
    step: useStore((s) => s.stepGitCommit),
    leave: useStore((s) => s.leaveGitHistory),
    openFile: useStore((s) => s.openHistoryFile)
  }
}
