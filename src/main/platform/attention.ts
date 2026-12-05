// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentEvent } from '../../shared/protocol'

export interface AttentionHost {
  setBadge(count: number): void
  isWindowFocused(): boolean
  notify(body: string, onClick: () => void): void
  sessionTitle(sessionId: string): string | undefined
  openSession(sessionId: string): void
}

export class AttentionTracker {
  private readonly waiting = new Set<string>()

  constructor(private readonly host: AttentionHost) {}

  observe(event: AgentEvent): void {
    if (event.type !== 'status') return
    const waits =
      event.status === 'awaiting-permission' ||
      event.status === 'awaiting-input' ||
      event.status === 'stopped'
    if (waits === this.waiting.has(event.sessionId)) return
    if (waits) this.waiting.add(event.sessionId)
    else this.waiting.delete(event.sessionId)
    this.host.setBadge(this.waiting.size)
    if (!waits || this.host.isWindowFocused()) return
    const title = this.host.sessionTitle(event.sessionId) ?? 'A session'
    const need = event.ask
      ? `— ${event.ask}`
      : event.status === 'awaiting-input'
        ? 'has a question for you'
        : event.status === 'stopped'
          ? 'stopped before finishing'
          : 'needs a permission'
    const sessionId = event.sessionId
    this.host.notify(`${title} ${need}`, () => this.host.openSession(sessionId))
  }
}
