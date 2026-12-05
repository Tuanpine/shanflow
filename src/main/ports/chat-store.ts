// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ParsedMessage } from '../store/chat-store'

export interface ChatStore {
  appendMessage(fromId: string, toId: string, entry: { fromTitle: string; text: string; title?: string }): void
  readMessages(a: string, b: string): ParsedMessage[]
  listPeers(sessionId: string): string[]
  readLatestMessage?(a: string, b: string): ParsedMessage | null
  deleteConversations(sessionId: string): void
}
