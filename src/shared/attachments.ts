// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
const OPEN = '<attached-files>'
const CLOSE = '</attached-files>'

export function buildAttachedFilesMarker(paths: string[]): string {
  const clean = paths.map((p) => p.trim()).filter(Boolean)
  if (clean.length === 0) return ''
  return `${OPEN}\n${clean.join('\n')}\n${CLOSE}`
}

export const unnamedFiles = (text: string, names: string[]): string[] =>
  names.filter((n) => !text.includes(`[${n}]`))

export function parseAttachedFilesMarker(text: string): { paths: string[]; strippedText: string } {
  const open = text.lastIndexOf(OPEN)
  if (open === -1) return { paths: [], strippedText: text }
  const close = text.indexOf(CLOSE, open)
  if (close === -1) return { paths: [], strippedText: text }
  const inner = text.slice(open + OPEN.length, close)
  const paths = inner
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
  const strippedText = (text.slice(0, open) + text.slice(close + CLOSE.length)).trim()
  return { paths, strippedText }
}
