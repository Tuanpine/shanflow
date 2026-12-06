// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentEngine, Project, Session } from '@shared/protocol'
import type { ProjectStore, SessionStore, TokenTurnRecord, UsageTurnSource } from '../ports'
import type { SessionRecord, TokenTurn } from './context-stats'
import { sessionType } from './usage-by-type'

type Sessions = Pick<SessionStore, 'listAllSessions'>
type Projects = Pick<ProjectStore, 'listProjects'>

export async function collectSourceRecords(
  sessions: Sessions,
  projects: Projects,
  source: UsageTurnSource,
  includeArchived: boolean
): Promise<SessionRecord[]> {
  const owners = new SessionOwners(sessions.listAllSessions(), projects.listProjects(), includeArchived)
  const grouped = new Map<string, { session: Session; project: Project; turns: TokenTurnRecord[] }>()
  for (const turn of await source.turns(includeArchived)) {
    const owner = owners.of(turn)
    if (!owner) continue
    const group = grouped.get(owner.session.id) ?? { ...owner, turns: [] }
    group.turns.push(turn)
    grouped.set(owner.session.id, group)
  }
  return [...grouped.values()].map(({ session, project, turns }) => sessionRecord(source.engine, session, project, turns))
}

class SessionOwners {
  private readonly byAgent = new Map<string, Session>()
  private readonly byId = new Map<string, Session>()
  private readonly projects: Map<string, Project>

  public constructor(
    sessions: readonly Session[],
    projects: readonly Project[],
    private readonly includeArchived: boolean
  ) {
    for (const s of sessions) {
      this.byId.set(s.id, s)
      if (s.agentSessionId) this.byAgent.set(s.agentSessionId, s)
    }
    this.projects = new Map(projects.map((p) => [p.id, p]))
  }

  public of(turn: TokenTurnRecord): { session: Session; project: Project } | undefined {
    const session = this.byAgent.get(turn.agentSessionId) ?? this.byId.get(turn.sessionId)
    const project = session && this.projects.get(session.projectId)
    if (!session || !project || (session.archived && !this.includeArchived)) return undefined
    return { session, project }
  }
}

function tokenTurn(r: TokenTurnRecord): TokenTurn {
  const turn: TokenTurn = { at: r.at, tokens: r.input + r.output, inputTotal: r.input, cacheRead: r.cachedInput, model: r.model ?? null }
  if (r.serviceTier && r.serviceTier !== 'standard') turn.serviceTier = r.serviceTier
  return r.contextTokens === undefined ? turn : { ...turn, promptTokens: r.contextTokens }
}

function sessionRecord(engine: AgentEngine, session: Session, project: Project, records: TokenTurnRecord[]): SessionRecord {
  const tokenTurns = records.map(tokenTurn).sort((a, b) => a.at - b.at)
  const last = tokenTurns.at(-1)
  return {
    engine,
    type: sessionType(session),
    sessionId: session.id,
    agentSessionId: session.agentSessionId ?? records[0]?.agentSessionId ?? session.id,
    title: session.title,
    archived: session.archived,
    projectId: project.id,
    projectName: project.name,
    cycles: [{ prompts: tokenTurns.length, closedAt: null, model: last?.model ?? null }],
    lastAssistantAt: last?.at ?? 0,
    currentModel: last?.model ?? null,
    tokenTurns,
    promptsAt: tokenTurns.map((t) => t.at)
  }
}
