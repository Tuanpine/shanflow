// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { McpApproval, SettingsSourceSlice } from '../ports'

export interface McpApprovalDeps {
  sources(projectPath: string): Promise<SettingsSourceSlice[]>
  isTracked(projectPath: string, file: string): Promise<boolean>
}

const union = (lists: (string[] | undefined)[]): string[] => [...new Set(lists.flatMap((l) => l ?? []))]

export function resolveApproval(sources: SettingsSourceSlice[], localTracked: boolean): McpApproval {
  const counts = sources.filter((s) => s.source === 'user' || s.source === 'managed' || (s.source === 'local' && !localTracked))
  const approveAll = counts.some((s) => s.source === 'managed' && s.enableAll)
    ? 'organization'
    : counts.some((s) => s.enableAll)
      ? 'user'
      : null
  return {
    approved: union(counts.map((s) => s.enabled)),
    rejected: union(sources.filter((s) => s.source !== 'flag').map((s) => s.disabled)),
    approveAll
  }
}

export async function readMcpApproval(projectPath: string, deps: McpApprovalDeps): Promise<McpApproval> {
  const sources = await deps.sources(projectPath)
  const local = sources.find((s) => s.source === 'local' && (s.enableAll || s.enabled?.length))
  const localTracked = local ? !local.path || (await deps.isTracked(projectPath, local.path)) : false
  return resolveApproval(sources, localTracked)
}
