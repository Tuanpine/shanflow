// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { Session, SmartRunView, SmartRunWorktree } from '@shared/protocol'

type Sessions = { sessions: readonly Pick<Session, 'id' | 'worktree'>[] }

export function runWorktreeOf(s: Sessions, sessionId: string | null | undefined): SmartRunWorktree | undefined {
  const wt = s.sessions.find((x) => x.id === sessionId)?.worktree
  return wt && { path: wt.path, name: wt.name }
}

export function inFolder(runs: readonly SmartRunView[], path: string | undefined): SmartRunView[] {
  return runs.filter((r) => r.worktree?.path === path)
}
