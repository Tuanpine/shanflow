// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ChatMessage, ConversationSummary } from '@shared/protocol'
import type { Ports } from '../../ports'

type ConversationReaderPorts = Pick<Ports, 'chatStore'>

export class ConversationReader {
  constructor(private readonly ports: ConversationReaderPorts) {}

  getChatHistory(sessionId: string, peerId: string): ChatMessage[] {
    return this.ports.chatStore.readMessages(sessionId, peerId).map((m) => ({
      fromTitle: m.fromTitle,
      at: m.at,
      text: m.text,
      ...(m.title ? { title: m.title } : {}),
      mine: m.from === sessionId
    }))
  }

  listConversations(sessionId: string): ConversationSummary[] {
    const chat = this.ports.chatStore
    const summaries: ConversationSummary[] = []
    for (const peerId of chat.listPeers(sessionId)) {
      const last = chat.readLatestMessage
        ? chat.readLatestMessage(sessionId, peerId)
        : (chat.readMessages(sessionId, peerId).at(-1) ?? null)
      if (!last) continue
      summaries.push({
        peerId,
        lastText: last.text,
        ...(last.title ? { lastTitle: last.title } : {}),
        lastAt: last.at,
        lastFromTitle: last.fromTitle
      })
    }
    return summaries.sort((a, b) => b.lastAt.localeCompare(a.lastAt))
  }
}
