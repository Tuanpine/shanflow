// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { McpApi, McpConfigScope, McpServerConfig } from '@shared/protocol'

export interface ServerRef {
  name: string
  scope: McpConfigScope
}

type SaveApi = Pick<McpApi, 'listMcpServerConfigs' | 'saveMcpServer' | 'removeMcpServer'>

export interface ServerEdit {
  before: ServerRef | null
  to: ServerRef
  config: McpServerConfig
}

export async function saveMcpServerEdit(api: SaveApi, projectId: string, { before, to, config }: ServerEdit): Promise<void> {
  const same = before?.name === to.name && before.scope === to.scope
  const taken = !same && (await api.listMcpServerConfigs(projectId)).some((s) => s.scope === to.scope && s.name === to.name)
  if (taken) throw new Error(`A ${to.scope} server named “${to.name}” already exists.`)
  await api.saveMcpServer(projectId, to.scope, to.name, config)
  if (before && !same) await api.removeMcpServer(projectId, before.scope, before.name)
}
