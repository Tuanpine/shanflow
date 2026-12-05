// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { SupportedModel } from '@shared/protocol'
import type { Ports } from '../ports'
import type { HandlerContext } from '../ipc/handler-context'

export interface CatalogReads {
  claude(): Promise<SupportedModel[]>
  providers(): SupportedModel[]
}

export function modelCatalog(ports: Ports, read: CatalogReads): Pick<HandlerContext, 'supportedModels' | 'claudeAuth'> {
  return {
    supportedModels: async () => {
      const [claude, codex] = await Promise.all([read.claude(), ports.codexEngine?.modelEntries().catch(() => []) ?? []])
      return [...claude, ...read.providers(), ...codex]
    },
    claudeAuth: () => read.claude().then(() => (ports.agent.claudeLogin ? ports.agent.claudeLogin() : 'unread'))
  }
}
