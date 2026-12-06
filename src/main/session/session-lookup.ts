// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { Project, Session } from '@shared/protocol'
import { sessionEngine } from '@shared/engines'
import type { EnginePolicy, Ports, Reach, SessionRef } from '../ports'

export function requireSession(ports: Pick<Ports, 'sessionStore'>, sessionId: string): Session {
  const session = ports.sessionStore.getSession(sessionId)
  if (!session) throw new Error(`Unknown session: ${sessionId}`)
  return session
}

export function requireProject(ports: Pick<Ports, 'projectStore'>, projectId: string): Project {
  const project = ports.projectStore.getProject(projectId)
  if (!project) throw new Error(`Unknown project: ${projectId}`)
  return project
}

export function projectPath(ports: Pick<Ports, 'projectStore'>, projectId: string): string {
  const project = ports.projectStore.getProject(projectId)
  if (!project) throw new Error(`No such project: ${projectId}`)
  return project.path
}

export function sessionRef(session: Session): SessionRef {
  return { sessionId: session.id, engine: sessionEngine(session), agentSessionId: session.agentSessionId }
}

export function takesNoAppPrompts(ports: Pick<Ports, 'sessionStore' | 'enginePolicy'>, sessionId: string): boolean {
  const session = ports.sessionStore.getSession(sessionId)
  return !!session && ports.enginePolicy?.acceptsAppPrompts(sessionRef(session)) === false
}

export function reachRefusal(policy: Pick<EnginePolicy, 'refusal'> | undefined, from: Session, via: Reach): string | undefined {
  return policy?.refusal(sessionRef(from), { engine: 'claude' }, via)
}
