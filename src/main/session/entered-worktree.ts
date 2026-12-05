// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { existsSync } from 'fs'
import { basename } from 'path'
import type { AgentEvent, EnteredWorktree } from '@shared/protocol'
import type { SessionStore, WorktreeMetaStore } from '../ports'
import { logger } from '../platform/logger'

const elog = logger('entered-worktree')

export interface EnteredWorktreeDeps {
  sessionStore: Pick<SessionStore, 'getSession' | 'upsertSession'>
  worktreeMetaStore: WorktreeMetaStore
  emit: (event: AgentEvent) => void
  exists?: (path: string) => boolean
}

export class EnteredWorktrees {
  public constructor(private readonly deps: EnteredWorktreeDeps) {}

  public move(sessionId: string, to: EnteredWorktree | null): void {
    const session = this.deps.sessionStore.getSession(sessionId)
    if (!session) return
    if (to) {
      session.enteredWorktree = to
      this.markAgentEntered(session.projectId, to)
    } else delete session.enteredWorktree
    elog.info(`[${sessionId.slice(0, 8)}] ${to ? `entered worktree ${to.path}` : 'left its worktree'}`)
    this.settle(sessionId, session)
  }

  public leaveIfGone(sessionId: string): boolean {
    const session = this.deps.sessionStore.getSession(sessionId)
    const gone = session?.enteredWorktree
    if (!session || !gone || (this.deps.exists ?? existsSync)(gone.path)) return false
    delete session.enteredWorktree
    this.settle(sessionId, session)
    const text = `The worktree ${basename(gone.path)} is gone. This session is back in its own folder.`
    this.deps.emit({
      type: 'note.added',
      sessionId,
      note: { id: `wt-gone-${Date.now()}`, kind: 'info', level: 'notice', text }
    })
    return true
  }

  private settle(sessionId: string, session: Parameters<SessionStore['upsertSession']>[0]): void {
    this.deps.sessionStore.upsertSession(session)
    this.deps.emit({ type: 'sessions.refreshed' })
    this.deps.emit({ type: 'changes.dirty', sessionId })
  }

  private markAgentEntered(projectId: string, to: EnteredWorktree): void {
    const { keptAt: _kept, ...known } = this.deps.worktreeMetaStore.getWorktreeMeta(to.path) ?? {
      projectId,
      path: to.path,
      name: basename(to.path),
      branch: to.branch ?? '',
      base: '',
      createdBranch: false
    }
    this.deps.worktreeMetaStore.upsertWorktreeMeta({ ...known, agentEntered: true })
  }
}
