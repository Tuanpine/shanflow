// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentEvent } from '@shared/protocol'
import { promptItems } from '../transcript'
import type { ServerNotification } from './server/protocol/ServerNotification'
import { textOf } from './user-messages'

export class AttachedPrompt {
  private shown = false

  public constructor(
    private readonly sessionId: string,
    private readonly turnId: string
  ) {}

  public rows(n: ServerNotification): AgentEvent[] {
    if (this.shown || n.method !== 'item/started' || n.params.turnId !== this.turnId || n.params.item.type !== 'userMessage') return []
    this.shown = true
    const { content } = n.params.item
    const images = content.flatMap((c) => (c.type === 'image' && 'url' in c ? [c.url] : []))
    const id = this.turnId
    return promptItems(textOf(content), images, { id, at: { at: Date.now() }, anchor: id }).map((item) => ({ type: 'sync.prompt', sessionId: this.sessionId, item }))
  }
}
