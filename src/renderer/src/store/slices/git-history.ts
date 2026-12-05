// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { sessionRoot, type GitCommit } from '@shared/protocol'
import {
  listHistory,
  loadMore,
  showCommit,
  showFile,
  stepCommit,
  type GitHistory,
  type HistoryPorts
} from '../../review/history/historyModel'
import type { Slice, StoreGet, StoreSet } from './kit'
import { changesShownAt } from './changes-place'

export interface GitHistorySlice {
  gitHistory: GitHistory | null
  listGitHistory(sessionId: string): void
  loadMoreHistory(): void
  showGitCommit(sessionId: string, commit: GitCommit, file?: string | null): void
  stepGitCommit(dir: 1 | -1): void
  leaveGitHistory(): void
  openHistoryFile(path: string): void
  showFileCommit(absPath: string, commit: GitCommit): void
}

const api = window.api

const portsOf = (set: StoreSet, get: StoreGet): HistoryPorts => ({
  cell: { get: () => get().gitHistory, set: (gitHistory) => set({ gitHistory }) },
  git: api
})

const openReader = (get: StoreGet): void => {
  const s = get()
  if (s.gitHistory?.shown && !s.reviewFull && !s.reviewDocked) void s.openReview()
}

export const createGitHistorySlice: Slice<GitHistorySlice> = (set, get) => ({
  gitHistory: null,

  listGitHistory: (sessionId) => listHistory(portsOf(set, get), sessionId),

  loadMoreHistory: () => void loadMore(portsOf(set, get)),

  showGitCommit: (sessionId, commit, file = null) => {
    if (get().tmOn) get().leaveTm()
    showCommit(portsOf(set, get), sessionId, commit, file)
    if (file) openReader(get)
  },

  stepGitCommit: (dir) => stepCommit(portsOf(set, get), dir),

  leaveGitHistory: () => {
    if (get().gitHistory) set({ gitHistory: null })
  },

  openHistoryFile: (path) => {
    showFile(portsOf(set, get), path)
    openReader(get)
  },

  showFileCommit: (absPath, commit) => {
    const s = get()
    const session = s.sessions.find((x) => x.id === s.activeId)
    if (!session) return
    const project = s.projects.find((p) => p.id === session.projectId)
    const root = [sessionRoot(session), project?.path].find((r) => r && absPath.startsWith(`${r}/`))
    if (!root) return
    if (changesShownAt(s) == null) s.summonTool('changes')
    get().showGitCommit(session.id, commit, commit.path ?? absPath.slice(root.length + 1))
  }
})
