// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { EnteredWorktree } from '@shared/protocol'

type MoveTool = 'EnterWorktree' | 'ExitWorktree'

const isMoveTool = (name: string): name is MoveTool => name === 'EnterWorktree' || name === 'ExitWorktree'

export class WorktreeMoves {
  private readonly pending = new Map<string, MoveTool>()

  public constructor(private readonly onMove: (to: EnteredWorktree | null) => void) {}

  public observeToolUse(id: string, name: string): void {
    if (isMoveTool(name)) this.pending.set(id, name)
  }

  public onToolResult(id: string, isError: boolean | undefined, toolUseResult: unknown): void {
    const tool = this.pending.get(id)
    if (!tool) return
    this.pending.delete(id)
    if (isError) return
    if (tool === 'ExitWorktree') return this.onMove(null)
    const r = toolUseResult as { worktreePath?: unknown; worktreeBranch?: unknown } | undefined
    if (typeof r?.worktreePath !== 'string') return
    this.onMove({ path: r.worktreePath, ...(typeof r.worktreeBranch === 'string' ? { branch: r.worktreeBranch } : {}) })
  }
}
