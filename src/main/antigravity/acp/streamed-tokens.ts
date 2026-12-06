// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentEvent } from '@shared/protocol'

const CHARS_PER_TOKEN = 4

export class StreamedTokens {
  private chars = 0

  public after(e: AgentEvent, turnId: string): AgentEvent[] {
    if (e.type !== 'assistant.delta' && e.type !== 'thinking.delta') return []
    this.chars += e.text.length
    return [{ type: 'tokens', sessionId: e.sessionId, turnId, tokens: Math.round(this.chars / CHARS_PER_TOKEN) }]
  }
}
