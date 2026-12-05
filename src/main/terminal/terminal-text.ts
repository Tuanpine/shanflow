// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { TerminalText } from '../ports'

export const MAX_TEXT_LINES = 200
export const MAX_TEXT_CHARS = 16_000

export function capLines(lines: readonly string[], cursor: number, earlier = 0): TerminalText {
  let start = lines.length
  let chars = -1
  while (start > 0 && lines.length - start < MAX_TEXT_LINES) {
    const next = chars + (lines[start - 1]?.length ?? 0) + 1
    if (next > MAX_TEXT_CHARS && start < lines.length) break
    chars = next
    start--
  }
  return { text: lines.slice(start).join('\n').slice(-MAX_TEXT_CHARS), cursor: String(cursor), omitted: earlier + start }
}

export function parseCursor(since: string | undefined): number | undefined {
  const trimmed = since?.trim()
  return trimmed && /^\d+$/.test(trimmed) ? Number(trimmed) : undefined
}
