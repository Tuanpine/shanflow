// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
const ESCAPES = /\x1b(?:\[[0-?]*[ -/]*[@-~]|O.|.)/g
const PRINTABLE = /[^\x00-\x1f\x7f]/
const LINE_ENDERS = ['\r', '\n', '\x03', '\x15']

export const endsLine = (data: string): boolean => LINE_ENDERS.some((c) => data.includes(c))

export function typingAfter(typing: boolean, data: string): boolean {
  const keys = data.replace(ESCAPES, '')
  const lastEnd = Math.max(...LINE_ENDERS.map((c) => keys.lastIndexOf(c)))
  if (PRINTABLE.test(keys.slice(lastEnd + 1))) return true
  return lastEnd >= 0 ? false : typing
}
