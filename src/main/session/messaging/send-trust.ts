// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentEvent } from '@shared/protocol'

export interface SendTrustStore {
  listSessions(): { id: string; trustedSendTargets?: string[] }[]
  saveSendTrust(sessionId: string, targets: string[]): void
}

export class SendTrustRegistry {
  private sendTrust = new Map<string, { all: boolean; targets: Set<string> }>()

  constructor(
    private emit: (event: AgentEvent) => void,
    private store: SendTrustStore
  ) {
    this.rehydrate()
  }

  private rehydrate(): void {
    for (const s of this.store.listSessions()) {
      const targets = s.trustedSendTargets ?? []
      if (targets.length) this.sendTrust.set(s.id, { all: false, targets: new Set(targets) })
    }
  }

  isTrusted(fromSessionId: string, targetId: string, allApplies: boolean): boolean {
    const t = this.sendTrust.get(fromSessionId)
    return !!t && ((t.all && allApplies) || t.targets.has(targetId))
  }

  grant(sessionId: string, targetId: string): void {
    const t = this.sendTrust.get(sessionId) ?? { all: false, targets: new Set<string>() }
    t.targets.add(targetId)
    this.sendTrust.set(sessionId, t)
    this.emitChanged(sessionId)
    this.store.saveSendTrust(sessionId, [...t.targets])
  }

  set(sessionId: string, all: boolean, targets: string[]): void {
    this.sendTrust.set(sessionId, { all, targets: new Set(targets) })
    this.emitChanged(sessionId)
    this.store.saveSendTrust(sessionId, targets)
  }

  clear(sessionId: string): void {
    this.sendTrust.delete(sessionId)
  }

  private emitChanged(sessionId: string): void {
    const t = this.sendTrust.get(sessionId) ?? { all: false, targets: new Set<string>() }
    this.emit({ type: 'sendTrust.changed', sessionId, all: t.all, targets: [...t.targets] })
  }
}
