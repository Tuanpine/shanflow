// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { asAgentSessionId, type Project, type Session } from '@shared/protocol'
import { knownEngine } from '@shared/engines'
import type { Persistence } from './store'

export class SessionsStore {
  constructor(
    private readonly persist: Persistence,
    private readonly sweepEphemeralEffort: (sessionId: string) => void
  ) {}

  private get data(): Persistence['data'] {
    return this.persist.data
  }

  public withBatch<T>(fn: () => T): T {
    return this.persist.withBatch(fn)
  }

  listSessions(): Session[] {
    return [...this.data.sessions]
      .filter((s) => !s.archived && knownEngine(s))
      .sort((a, b) => b.lastActiveAt - a.lastActiveAt)
  }

  listAllSessions(): Session[] {
    return [...this.data.sessions]
  }

  getSession(id: string): Session | undefined {
    return this.data.sessions.find((s) => s.id === id)
  }

  findByAgentSessionId(agentSessionId: string): Session | undefined {
    return this.data.sessions.find((s) => s.agentSessionId === agentSessionId)
  }

  upsertSession(session: Session): void {
    const i = this.data.sessions.findIndex((s) => s.id === session.id)
    if (i >= 0) this.data.sessions[i] = session
    else this.data.sessions.push(session)
    this.persist.flush()
  }

  public repointAgentSessionId(sessionId: string, agentSessionId: string): void {
    const session = this.data.sessions.find((s) => s.id === sessionId)
    if (!session || session.agentSessionId === agentSessionId) return
    const old = session.agentSessionId
    if (old && !this.data.hiddenAgentSessionIds.includes(old)) {
      this.data.hiddenAgentSessionIds.push(old)
    }
    session.agentSessionId = asAgentSessionId(agentSessionId)
    this.persist.flush()
  }

  public retireAgentSessionId(sessionId: string): void {
    const session = this.data.sessions.find((s) => s.id === sessionId)
    const old = session?.agentSessionId
    if (!session || !old) return
    if (!this.data.hiddenAgentSessionIds.includes(old)) this.data.hiddenAgentSessionIds.push(old)
    delete session.agentSessionId
    this.persist.flush()
  }

  deleteSession(id: string): void {
    const session = this.data.sessions.find((s) => s.id === id)
    if (session?.agentSessionId && !this.data.hiddenAgentSessionIds.includes(session.agentSessionId)) {
      this.data.hiddenAgentSessionIds.push(session.agentSessionId)
    }
    this.data.sessions = this.data.sessions.filter((s) => s.id !== id)
    this.sweepEphemeralEffort(id)
    if (session) {
      const project = this.data.projects.find((p) => p.id === session.projectId)
      if (project?.sessionOrder?.includes(id)) {
        project.sessionOrder = project.sessionOrder.filter((sid) => sid !== id)
      }
    }
    this.persist.flush()
  }

  moveSession(sessionId: string, targetProjectId: string): { from: Session; to: Project } | undefined {
    const session = this.data.sessions.find((s) => s.id === sessionId)
    const target = this.data.projects.find((p) => p.id === targetProjectId)
    if (!session || !target || session.projectId === targetProjectId) return undefined
    const fromProject = this.data.projects.find((p) => p.id === session.projectId)
    if (fromProject?.sessionOrder?.includes(sessionId)) {
      fromProject.sessionOrder = fromProject.sessionOrder.filter((id) => id !== sessionId)
    }
    if (target.sessionOrder) target.sessionOrder = [...target.sessionOrder, sessionId]
    session.projectId = target.id
    session.projectPath = target.path
    delete session.groupId
    this.persist.flush()
    return { from: session, to: target }
  }

  isHidden(agentSessionId: string): boolean {
    return this.data.hiddenAgentSessionIds.includes(agentSessionId)
  }

  saveSessionOrder(projectId: string, orderedIds: string[]): Project | undefined {
    const project = this.data.projects.find((p) => p.id === projectId)
    if (!project) return undefined
    project.sessionOrder = orderedIds
    this.persist.flush()
    return project
  }

  saveSendTrust(sessionId: string, targets: string[]): void {
    const session = this.data.sessions.find((s) => s.id === sessionId)
    if (!session) return
    if (targets.length) session.trustedSendTargets = [...targets]
    else delete session.trustedSendTargets
    this.persist.flush()
  }
}
