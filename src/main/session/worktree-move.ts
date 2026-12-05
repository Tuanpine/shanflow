// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { MoveToWorktreeResult, Session } from '@shared/protocol'
import type { AgentRun, Ports } from '../ports'
import { logger } from '../platform/logger'
import { requireSession } from './session-lookup'
import type { WorktreeCoordinator } from './worktree-coordinator'

const mlog = logger('worktree')

export interface WorktreeMoveHost {
  engine: {
    isRunning: (sessionId: string) => boolean
    parkedRun: (sessionId: string) => AgentRun | undefined
    evictParked: (sessionId: string) => void
  }
  worktrees: Pick<WorktreeCoordinator, 'createForProject'>
}

const atWork = (run: AgentRun | undefined): boolean => !!run && (!!run.hasBackgroundTasks?.() || !!run.hasPendingTurns?.())

export class WorktreeMove {
  public constructor(
    private readonly ports: Pick<Ports, 'sessionStore' | 'transcripts' | 'worktreeMetaStore'>,
    private readonly host: WorktreeMoveHost
  ) {}

  public async move(sessionId: string, name: string): Promise<MoveToWorktreeResult> {
    const session = requireSession(this.ports, sessionId)
    if (session.worktree || session.enteredWorktree) return { ok: false, reason: 'invalid' }
    if (this.mainCheckoutBusy(session)) return { ok: false, reason: 'busy' }
    const res = await this.host.worktrees.createForProject(session.projectId, name, undefined, true)
    if (!res.ok) return res
    const { worktree } = res
    this.host.engine.evictParked(sessionId)
    if (session.agentSessionId && !this.ports.transcripts.moveTranscript(session.projectPath, worktree.path, session.agentSessionId))
      mlog.warn(`[${sessionId.slice(0, 8)}] transcript stays where it was; resume finds it by id`)
    const base = this.ports.worktreeMetaStore.getWorktreeMeta(worktree.path)?.base ?? ''
    const moved: Session = { ...session, worktree: { path: worktree.path, name: worktree.name, branch: worktree.branch, base, createdBranch: true } }
    delete moved.groupId
    this.ports.sessionStore.upsertSession(moved)
    mlog.info(`[${sessionId.slice(0, 8)}] moved to the new worktree ${worktree.name}`)
    return { ok: true, worktree, session: moved }
  }

  private mainCheckoutBusy(session: Session): boolean {
    return this.ports.sessionStore
      .listAllSessions()
      .some(
        (s) =>
          s.projectId === session.projectId &&
          !s.worktree &&
          !s.enteredWorktree &&
          (this.host.engine.isRunning(s.id) || atWork(this.host.engine.parkedRun(s.id)))
      )
  }
}
