// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { Persistence } from './store'

export interface PersistedWorktree {
  projectId: string
  path: string
  name: string
  branch: string
  base: string
  createdBranch: boolean
  createdAt?: number
  keptAt?: number
  agentEntered?: true
}

export class WorktreesMetaStore {
  constructor(private readonly persist: Persistence) {}

  private get data(): Persistence['data'] {
    return this.persist.data
  }

  listWorktreeMeta(projectId: string): PersistedWorktree[] {
    return this.data.worktrees.filter((w) => w.projectId === projectId)
  }

  getWorktreeMeta(path: string): PersistedWorktree | undefined {
    return this.data.worktrees.find((w) => w.path === path)
  }

  upsertWorktreeMeta(meta: PersistedWorktree): void {
    const i = this.data.worktrees.findIndex((w) => w.path === meta.path)
    if (i >= 0) this.data.worktrees[i] = meta
    else this.data.worktrees.push(meta)
    this.persist.flush()
  }

  deleteWorktreeMeta(path: string): void {
    this.data.worktrees = this.data.worktrees.filter((w) => w.path !== path)
    this.persist.flush()
  }
}
