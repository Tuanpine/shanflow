// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export interface SettingsSourceSlice {
  source: 'user' | 'project' | 'local' | 'managed' | 'flag'
  path?: string
  enableAll?: boolean
  enabled?: string[]
  disabled?: string[]
}

export interface McpApproval {
  approved: string[]
  rejected: string[]
  approveAll: 'user' | 'organization' | null
  untilQuit?: string[]
}

export type McpDecision = 'approve' | 'reject' | 'forget'

export interface McpApprovalRecord {
  read(projectPath: string): Promise<McpApproval>
  decide(projectPath: string, name: string, decision: McpDecision): void
}
