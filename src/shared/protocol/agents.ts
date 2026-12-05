// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export interface AgentSummary {
  name: string
  description: string
  model?: string
}

export interface AgentsApi {
  listAgents(sessionId: string): Promise<AgentSummary[]>
}
