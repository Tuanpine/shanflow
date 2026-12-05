// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
const LEAD = 'Carry out the request below, then send the RESULT as a message to '
const NAMED = /^the session named "([^"]*)"/
const REQUEST = 'Request: '

export function relayPrompt(target: string, intent: string): string {
  const aim = target
    ? `the session named "${target}" (call \`send_message_to_session\` directly — do NOT call list_sessions; the app resolves the name and will ask me to disambiguate if needed)`
    : 'the relevant session in this project (use `list_sessions` to find it; ask me if unclear)'
  return [
    `${LEAD}${aim}.`,
    `If the request is itself the message to send (e.g. "say hello"), just send that text.`,
    `If it asks you to produce something from this conversation (e.g. "summarize this conversation"), do that work first and send the output.`,
    `Keep the sent message self-contained. I may be asked to confirm before it goes out.`,
    ``,
    `${REQUEST}${intent}`
  ].join('\n')
}

export function typedForm(text: string): string {
  const at = text.indexOf(`\n\n${REQUEST}`)
  if (!text.startsWith(LEAD) || at < 0) return text
  const intent = text.slice(at + REQUEST.length + 2).trim()
  const target = NAMED.exec(text.slice(LEAD.length))?.[1]
  if (!target) return `/send-message ${intent}`
  return `#${target.includes(' ') ? `"${target}"` : target} ${intent}`
}
