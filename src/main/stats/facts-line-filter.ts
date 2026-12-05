// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
const bytes = (s: string): Buffer => Buffer.from(s)

interface Needle {
  full: Buffer
  lead: number
  tail: Buffer
}

const needle = (s: string, lead: number): Needle => ({ full: bytes(s), lead, tail: bytes(s.slice(lead)) })

const TYPE_KEY = needle('"type":"', 2)
const ORIGIN_KEY = needle('"origin":', 4)

const ASSISTANT = 1
const USER = 2
const SYSTEM = 4
const ATTACHMENT = 8
const QUEUED_COMMAND = 16
const TOOL_RESULT = 32
const TEXT = 64
const IMAGE = 128
const ANY_TYPE = 256
const VALUES: ReadonlyArray<readonly [Buffer, number]> = [
  [bytes('assistant"'), ASSISTANT],
  [bytes('user"'), USER],
  [bytes('system"'), SYSTEM],
  [bytes('attachment"'), ATTACHMENT],
  [bytes('queued_command"'), QUEUED_COMMAND],
  [bytes('tool_result"'), TOOL_RESULT],
  [bytes('text"'), TEXT],
  [bytes('image"'), IMAGE]
]

const SKIPPED_KINDS = ['api-request-blob', 'api-request', 'api-request-shape', 'file-history-snapshot', 'file-history-delta'].map(
  (kind) => bytes(`{"type":"${kind}"`)
)

const ASSISTANT_TAIL_BYTES = 2048

function matchesAt(line: Buffer, at: number, pattern: Buffer): boolean {
  if (at < 0 || at + pattern.length > line.length) return false
  for (let i = 0; i < pattern.length; i++) if (line[at + i] !== pattern[i]) return false
  return true
}

function find(line: Buffer, n: Needle, from: number): number {
  for (let at = line.indexOf(n.tail, from + n.lead); at >= 0; at = line.indexOf(n.tail, at + 1)) {
    if (matchesAt(line, at - n.lead, n.full)) return at - n.lead
  }
  return -1
}

function typeAt(line: Buffer, keyAt: number): number {
  const at = keyAt + TYPE_KEY.full.length
  for (const [value, bit] of VALUES) if (matchesAt(line, at, value)) return bit
  return 0
}

function typesIn(line: Buffer, from = 0): number {
  let types = 0
  for (let at = find(line, TYPE_KEY, from); at >= 0; at = find(line, TYPE_KEY, at + 1)) types |= ANY_TYPE | typeAt(line, at)
  return types
}

const endsAsAssistant = (line: Buffer): boolean => (typesIn(line, Math.max(0, line.length - ASSISTANT_TAIL_BYTES)) & ASSISTANT) !== 0

const startsWith = (line: Buffer, prefix: Buffer): boolean => matchesAt(line, 0, prefix)

export function keepFactsLine(line: Buffer): boolean {
  if (SKIPPED_KINDS.some((kind) => startsWith(line, kind))) return false
  if (endsAsAssistant(line)) return true
  const types = typesIn(line)
  if (types & (ASSISTANT | SYSTEM)) return true
  if (types & ATTACHMENT) return (types & (QUEUED_COMMAND | USER)) !== 0
  const toolResultsOnly = (types & (USER | TOOL_RESULT)) === (USER | TOOL_RESULT) && !(types & (TEXT | IMAGE))
  return !toolResultsOnly || find(line, ORIGIN_KEY, 0) >= 0
}

export function keepTokenLine(line: Buffer): boolean {
  if (endsAsAssistant(line)) return true
  const types = typesIn(line)
  return !(types & ANY_TYPE) || (types & ASSISTANT) !== 0
}
