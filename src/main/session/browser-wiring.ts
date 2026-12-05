// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentEvent } from '@shared/protocol'
import type { Ports } from '../ports'
import type { TurnEvents } from './turn/turn-events'

export interface BrowserWiringDeps {
  events: TurnEvents
  ports: Ports
  emit: (event: AgentEvent) => void
}

export function wireBrowser({ events, ports, emit }: BrowserWiringDeps): void {
  const browser = ports.browser
  if (!browser) return
  browser.subscribe(emit)
  events.on('sessionStatus', (id, status) => browser.onSessionStatus(id, status))
  events.on('stopRequested', (id) => browser.stopTurn(id))
}
