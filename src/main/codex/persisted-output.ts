// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export const PERSISTED_OUTPUT_BYTES = 65_536

export const PERSISTED_OUTPUT_MARKER = '\n... command output truncated for persistence ...\n'

const utf8Length = (text: string): number => Buffer.byteLength(text, 'utf8')

const SIDE_BYTES = (PERSISTED_OUTPUT_BYTES - utf8Length(PERSISTED_OUTPUT_MARKER)) / 2

export function persistedOutput(text: string): string {
  if (utf8Length(text) <= PERSISTED_OUTPUT_BYTES) return text
  return text.slice(0, headEnd(text)) + PERSISTED_OUTPUT_MARKER + text.slice(tailStart(text))
}

function headEnd(text: string): number {
  let bytes = 0
  let at = 0
  while (at < text.length) {
    const width = isPairAt(text, at) ? 2 : 1
    bytes += utf8Width(text.codePointAt(at) ?? 0)
    if (bytes > SIDE_BYTES) return at
    at += width
  }
  return at
}

function tailStart(text: string): number {
  let bytes = 0
  let at = text.length
  while (at > 0) {
    const width = at >= 2 && isPairAt(text, at - 2) ? 2 : 1
    bytes += utf8Width(text.codePointAt(at - width) ?? 0)
    if (bytes > SIDE_BYTES) return at
    at -= width
  }
  return at
}

const isPairAt = (text: string, at: number): boolean => isHigh(text.charCodeAt(at)) && isLow(text.charCodeAt(at + 1))
const isHigh = (code: number): boolean => code >= 0xd800 && code <= 0xdbff
const isLow = (code: number): boolean => code >= 0xdc00 && code <= 0xdfff

function utf8Width(point: number): number {
  if (point < 0x80) return 1
  if (point < 0x800) return 2
  return point < 0x10000 ? 3 : 4
}
