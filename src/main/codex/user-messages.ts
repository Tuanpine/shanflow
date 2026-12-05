// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { isTaskNotification, parseInjectPrompt, parseNestPrompt } from '../transcript'
import type { ThreadItem } from './server/protocol/v2/ThreadItem'
import type { Turn } from './server/protocol/v2/Turn'
import type { UserInput } from './server/protocol/v2/UserInput'

export type UserMessage = Extract<ThreadItem, { type: 'userMessage' }>

const NOTIFICATION_ENVELOPE = '<subagent_notification>'

export const textOf = (content: UserInput[]): string => content.flatMap((c) => (c.type === 'text' ? [c.text] : [])).join('\n')

export function isContinuation(turn: Turn): boolean {
  return turn.items.every((item) => item.type !== 'userMessage' || isEnvelope(item))
}

export function isOwnReply(item: UserMessage): boolean {
  const text = textOf(item.content)
  return !isEnvelope(item) && !parseInjectPrompt(text) && !parseNestPrompt(text) && !isTaskNotification(text)
}

export function isEnvelope(item: ThreadItem): boolean {
  return item.type === 'userMessage' && textOf(item.content).trim().startsWith(NOTIFICATION_ENVELOPE)
}
