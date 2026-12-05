// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { DiagramCheck } from '../ports/diagram-validator'
import { sourceLine } from './source-line'

const MAX_LINES = 4
const MAX_LINE_CHARS = 200
const LINE_RE = /\bline (\d+)/

export function invalidDiagram(err: unknown, code: string): DiagramCheck {
  const message = err instanceof Error ? err.message : String(err)
  const parsed = LINE_RE.exec(message)?.[1]
  return {
    status: 'invalid',
    message: brief(message, err),
    line: parsed === undefined ? undefined : sourceLine(code, Number(parsed))
  }
}

function brief(message: string, err: unknown): string {
  const keep = err instanceof Error && err.name === 'UnknownDiagramError' ? 1 : MAX_LINES
  return message
    .split('\n')
    .slice(0, keep)
    .map((line) => (line.length > MAX_LINE_CHARS ? `${line.slice(0, MAX_LINE_CHARS - 1)}…` : line))
    .join('\n')
}
