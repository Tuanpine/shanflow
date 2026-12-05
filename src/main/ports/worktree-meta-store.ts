// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { PersistedWorktree } from '../store/worktrees-meta'

export interface WorktreeMetaStore {
  listWorktreeMeta(projectId: string): PersistedWorktree[]
  getWorktreeMeta(path: string): PersistedWorktree | undefined
  upsertWorktreeMeta(meta: PersistedWorktree): void
  deleteWorktreeMeta(path: string): void
}
