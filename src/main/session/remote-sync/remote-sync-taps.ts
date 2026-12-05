// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentEvent } from '@shared/protocol'
import type { TurnEvents } from '../turn/turn-events'
import type { RemoteSyncCoordinator } from './remote-sync-coordinator'

export function republishFacts(events: TurnEvents, emit: (event: AgentEvent) => void): (event: AgentEvent) => void {
  return (e) => {
    emit(e)
    if (e.type === 'status') events.publish('sessionStatus', e.sessionId, e.status)
    else if (e.type === 'permission.request') events.publish('permissionOpened', e.sessionId, e.request)
    else if (e.type === 'gate.cancelled') events.publish('gateCancelled', e.sessionId, e.requestId)
    if (e.type === 'permission.request' || e.type === 'question.asked' || e.type === 'message.confirm')
      events.publish('gateOpened', e.sessionId)
  }
}

export function subscribeRemoteSync(events: TurnEvents, remoteSync: RemoteSyncCoordinator): void {
  events.on('sessionStatus', (id, status) => remoteSync.onSessionStatus(id, status))
  events.on('permissionOpened', (id, request) => remoteSync.onGateOpened(id, request))
  events.on('gateSettled', (id, requestId) => remoteSync.onGateSettled(id, requestId))
  events.on('gateCancelled', (id, requestId) => remoteSync.onGateSettled(id, requestId))
}
