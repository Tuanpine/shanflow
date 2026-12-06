// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ActionCard, AgentEvent } from '@shared/protocol'
import type { StepUpdate } from './step-types'

export interface Seen {
  itemId: string
  card?: ActionCard | undefined
  settled?: true | undefined
  streamed: string
  thinking: string
  thinkingClosed?: true | undefined
}

export function answerEvents(u: StepUpdate, state: Seen, turn: { sessionId: string; turnId: string }): AgentEvent[] {
  const events: AgentEvent[] = []
  const thinkingId = `${state.itemId}#thinking`
  if (u.thinkingDelta) {
    state.thinking += u.thinkingDelta
    events.push({ type: 'thinking.delta', ...turn, text: u.thinkingDelta, itemId: thinkingId })
  }
  const thinking = u.thinking ?? state.thinking
  if ((!!u.textDelta || u.status === 'DONE') && thinking && !state.thinkingClosed) {
    state.thinkingClosed = true
    events.push({ type: 'thinking', ...turn, text: thinking, itemId: thinkingId })
  }
  const text = answerText(u, state)
  if (text) events.push({ type: 'assistant.delta', ...turn, text, itemId: state.itemId })
  return events
}

function answerText(u: StepUpdate, state: Seen): string {
  let text = u.textDelta ?? ''
  if (u.status === 'DONE' && u.text !== undefined) {
    const seen = state.streamed + text
    text += u.text.length > seen.length && u.text.startsWith(seen) ? u.text.slice(seen.length) : ''
  }
  state.streamed += text
  return text
}
