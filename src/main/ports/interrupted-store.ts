// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export interface InterruptedStore {
  record(agentSessionId: string, id: string, text: string): void
  delete(agentSessionId: string): void
  copy(fromAgentSessionId: string, toAgentSessionId: string): void
}
