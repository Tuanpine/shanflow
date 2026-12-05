// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { McpApprovedBy, McpProjectApproval } from '@shared/protocol'
import type { McpApproval } from '../ports'

export function approvedByOf(name: string, approval: McpApproval | undefined): McpApprovedBy | undefined {
  if (approval?.untilQuit?.includes(name)) return 'until-quit'
  if (!approval?.approveAll || approval.approved.includes(name) || approval.rejected.includes(name)) return undefined
  return approval.approveAll === 'organization' ? 'organization' : 'user-setting'
}

export function projectApproval(name: string, approval: McpApproval | undefined): McpProjectApproval {
  const by = approvedByOf(name, approval)
  const state = approval?.rejected.includes(name) ? 'rejected' : approval?.approved.includes(name) || by ? 'approved' : 'pending'
  return by ? { state, by } : { state }
}
