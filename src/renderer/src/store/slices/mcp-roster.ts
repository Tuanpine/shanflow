// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { EventHandlers, Slice } from './kit'

export interface McpRosterSlice {
  mcpRosterRev: number
}

export const createMcpRosterSlice: Slice<McpRosterSlice> = () => ({ mcpRosterRev: 0 })

export const mcpRosterEvents: EventHandlers<'mcp.rosterChanged'> = {
  'mcp.rosterChanged': (set) => set((s) => ({ mcpRosterRev: s.mcpRosterRev + 1 }))
}
