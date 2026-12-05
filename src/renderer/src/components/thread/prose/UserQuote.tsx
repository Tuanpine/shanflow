// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { decodeQuotes } from '../../lib/user-wire'

export const quotesAsMarkdown = (text: string): string =>
  decodeQuotes(text, (body) =>
    body
      .split('\n')
      .map((l) => `> ${l}`)
      .join('\n')
  )

export function UserQuote({ text }: { text: string }) {
  return (
    <blockquote className="pc-quote">
      <span className="q-text">{text}</span>
    </blockquote>
  )
}
