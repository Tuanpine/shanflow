// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { McpApproval } from '../ports'

export function spawnRejectedMcpjson(declared: string[], approval: McpApproval): string[] {
  const undecided = approval.approveAll ? [] : declared.filter((n) => !approval.approved.includes(n))
  return [...new Set([...approval.rejected, ...undecided])]
}
