// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { sessionRoot, type Session } from '@shared/protocol'
import { isClaudeSession } from '@shared/engines'
import type { AgentRun, Ports } from '../ports'
import { McpCoordinator, type McpSessionOverrides } from './mcp-coordinator'
import { McpApprovalCache } from './mcp-approval-cache'
import type { TurnEngine } from './turn/turn-engine'
import { projectPath } from './session-lookup'

type McpEngine = Pick<TurnEngine, 'liveRun' | 'parkedRun' | 'evictParked' | 'discardWarmNewFor'>

export function primedMcpApprovals(ports: Ports): McpApprovalCache {
  const approvals = new McpApprovalCache(ports.mcpApproval)
  const paths = [
    ...ports.projectStore.listProjects().map((p) => p.path),
    ...ports.sessionStore.listSessions().filter((s) => !s.archived).map((s) => s.projectPath)
  ]
  for (const path of new Set(paths)) void approvals.refresh(path)
  return approvals
}

export function buildMcpCoordinator(
  ports: Ports,
  engine: McpEngine,
  overrides: McpSessionOverrides,
  approvals: McpApprovalCache
): McpCoordinator {
  const claudeRuns = (keep: (s: Session) => boolean): AgentRun[] =>
    ports.sessionStore
      .listSessions()
      .filter((s) => isClaudeSession(s) && keep(s))
      .flatMap((s) => engine.liveRun(s.id) ?? engine.parkedRun(s.id) ?? [])
  const host = {
    projectPath: (id: string) => projectPath(ports, id),
    activeRun: (id: string) => engine.liveRun(id),
    parkedRun: (id: string) => engine.parkedRun(id),
    evictParked: (id: string) => engine.evictParked(id),
    projectRuns: (id: string) => {
      const root = projectPath(ports, id)
      return claudeRuns((s) => s.projectId === id && sessionRoot(s) === root)
    },
    allRuns: () => claudeRuns(() => true),
    discardWarmNew: (id: string) => engine.discardWarmNewFor(id)
  }
  return new McpCoordinator(ports, host, overrides, approvals)
}
