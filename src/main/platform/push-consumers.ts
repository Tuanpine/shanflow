// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { WebContents } from 'electron'
import { CHANNELS } from '@shared/protocol'
import type { TimelinePushBody } from '../session/timeline-coordinator'

export class TimelineConsumers {
  private readonly consumers = new Map<WebContents, string>()

  constructor(
    private readonly deps: {
      sessionProjectId(sessionId: string): string | undefined
      resyncCheckpoint(projectId: string, files: string[]): void
    }
  ) {}

  register(wc: WebContents, sessionId: string): void {
    if (!this.consumers.has(wc)) wc.once('destroyed', () => this.consumers.delete(wc))
    this.consumers.set(wc, sessionId)
  }

  unregister(wc: WebContents): void {
    this.consumers.delete(wc)
  }

  push(projectId: string, body: TimelinePushBody): void {
    if (body.kind === 'append' && body.point.sessionId !== '') {
      this.deps.resyncCheckpoint(projectId, body.point.files.map((f) => f.path))
    }
    for (const [wc, sessionId] of this.consumers) {
      if (wc.isDestroyed()) {
        this.consumers.delete(wc)
        continue
      }
      if (this.deps.sessionProjectId(sessionId) !== projectId) continue
      wc.send(CHANNELS.timeline, { ...body, sessionId })
    }
  }
}
