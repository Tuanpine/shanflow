// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { relayPrompt } from '../../transcript'

const stripQuotes = (s: string) => s.trim().replace(/^["']|["']$/g, '').trim()

export function parseTargetIntent(s: string): { target: string; intent: string } {
  const hashQuoted = /^#"([^"]+)"\s*([\s\S]*)$/.exec(s)
  if (hashQuoted) return { target: (hashQuoted[1] ?? '').trim(), intent: stripQuotes(hashQuoted[2] ?? '') }
  const quoted = /^"([^"]+)"\s*([\s\S]*)$/.exec(s)
  if (quoted) return { target: stripQuotes(quoted[1] ?? '').replace(/^#/, ''), intent: stripQuotes(quoted[2] ?? '') }
  const hash = /^#(\S+)\s*([\s\S]*)$/.exec(s)
  if (hash) return { target: hash[1] ?? '', intent: stripQuotes(hash[2] ?? '') }
  return { target: '', intent: stripQuotes(s) }
}

export function expandSendCommand(prompt: string): string {
  const t = prompt.trim()
  let rest: string | null = null
  if (/^\/send-message\b/.test(t)) rest = t.replace(/^\/send-message\b/, '').trim()
  else if (/^#\S/.test(t)) rest = t
  if (rest === null) return prompt

  const { target, intent } = parseTargetIntent(rest)
  if (!intent) {
    return 'I want to message another session. Ask me what the message should say, then send it with `send_message_to_session`.'
  }
  return relayPrompt(target, intent)
}
