// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentEngine, BaseEvent } from './domain'

export type ComputerAppWarning = 'runs-commands' | 'files' | 'system-settings' | 'passwords'

export interface ComputerApp {
  id: string
  name: string
  warning?: ComputerAppWarning
}

export type ComputerPermission = 'accessibility' | 'screen'

export interface ComputerCardFacts {
  apps?: ComputerApp[]
  missing?: ComputerPermission[]
}

export type ComputerUseEvent = BaseEvent & { type: 'computer.using'; engine: AgentEngine; using: boolean }

export interface ComputerUseApi {
  openComputerPermission(permission: ComputerPermission): Promise<void>
  quitAndReopen(): Promise<void>
}
