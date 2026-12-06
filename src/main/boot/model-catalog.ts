// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { SupportedModel } from '@shared/protocol'
import { externalEngines, type Ports } from '../ports'
import type { HandlerContext } from '../ipc/handler-context'

export interface CatalogReads {
  claude(): Promise<SupportedModel[]>
  providers(): SupportedModel[]
}

export function modelCatalog(ports: Ports, read: CatalogReads): Pick<HandlerContext, 'supportedModels' | 'claudeAuth'> {
  return {
    supportedModels: async () => {
      const others = externalEngines(ports).map((e) => e.modelEntries().catch(() => []))
      const [claude, ...rest] = await Promise.all([read.claude(), ...others])
      return [...claude, ...read.providers(), ...rest.flat()]
    },
    claudeAuth: () => read.claude().then(() => (ports.agent.claudeLogin ? ports.agent.claudeLogin() : 'unread'))
  }
}
