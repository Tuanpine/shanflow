// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { sessionRoot, type FilesWorktree } from '@shared/protocol'
import type { State } from './types'

export function filesRoot(s: Pick<State, 'sessions' | 'projects' | 'activeId'>, projectId: string | null | undefined): string | undefined {
  const sess = s.sessions.find((x) => x.id === s.activeId)
  if (sess && sess.projectId === projectId) return sessionRoot(sess)
  return s.projects.find((p) => p.id === projectId)?.path
}

export function filesWorktree(s: Pick<State, 'sessions' | 'activeId'>, projectId: string | null | undefined): FilesWorktree | undefined {
  const sess = s.sessions.find((x) => x.id === s.activeId)
  if (!sess || sess.projectId !== projectId) return undefined
  if (sess.enteredWorktree) return { name: sess.enteredWorktree.path.split(/[\\/]/).pop()!, branch: sess.enteredWorktree.branch }
  return sess.worktree && { name: sess.worktree.name, branch: sess.worktree.branch }
}
