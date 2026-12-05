// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useRef, useState } from 'react'
import {
  leaveHistory,
  listHistory,
  loadMore,
  showCommit,
  showFile,
  stepCommit,
  type GitHistory,
  type HistoryPorts,
  type HistoryVM
} from './historyModel'

export function useLocalHistory(sessionId: string | null): HistoryVM {
  const [state, setState] = useState<GitHistory | null>(null)
  const ref = useRef<GitHistory | null>(null)
  const ports: HistoryPorts = {
    cell: {
      get: () => ref.current,
      set: (h) => {
        ref.current = h
        setState(h)
      }
    },
    git: window.api
  }
  return {
    state: state?.sessionId === sessionId ? state : null,
    list: () => {
      if (sessionId) listHistory(ports, sessionId)
    },
    more: () => void loadMore(ports),
    show: (commit, file) => {
      if (sessionId) showCommit(ports, sessionId, commit, file ?? null)
    },
    step: (dir) => stepCommit(ports, dir),
    leave: () => leaveHistory(ports),
    openFile: (path) => showFile(ports, path)
  }
}
