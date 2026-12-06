// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentEngine } from '@shared/protocol'
import { ENGINE_NAME } from '@shared/codex'

const ENGINE_WORDS: Record<AgentEngine, RegExp> = {
  codex: /\b(codex|gpt)/i,
  claude: /\b(claude|opus|sonnet|haiku)\b/i,
  antigravity: /\b(antigravity|gemini)\b/i
}

const PATHS = /\S*[/\\]\S*|\S+\.md\b|\.(claude|codex|gemini)\b/gi

const REQUEST = /\b(ask|asks|use|using|run|have|get|let|review|check|double-check|verify|consult|delegate|spawn|second opinion|sub-?agents?|look (into|at|over))\b/i

export const MIN_QUOTE_CHARS = 12

const squash = (text: string): string => text.replace(/\s+/g, ' ').trim().toLowerCase()

export interface AskSources {
  turn: readonly string[]
  rules: () => Promise<readonly string[]>
}

export async function askRefusal(engine: AgentEngine, quote: string, sources: AskSources): Promise<string | undefined> {
  const words = squash(quote)
  if (words.length < MIN_QUOTE_CHARS || !ENGINE_WORDS[engine].test(words.replace(PATHS, ' ')) || !REQUEST.test(words)) {
    return `user_request must be the user's own words asking for ${ENGINE_NAME[engine]}, copied exactly, and they must ask for it by name or one of its models.`
  }
  const found = (texts: readonly string[]): boolean => texts.some((t) => squash(t).includes(words))
  if (found(sources.turn) || found(await sources.rules())) return undefined
  return `The user didn't ask for this: user_request isn't in their messages this turn, or in their rules or memory. Copy their words exactly, or do the work yourself.`
}
