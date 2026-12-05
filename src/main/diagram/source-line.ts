// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
const COMMENT = /^\s*%%(?!\{)./
const DIRECTIVE_LINE = /^\s*%%\{.*\}%%\s*$/

const isBlank = (line: string): boolean => line.trim() === '' || DIRECTIVE_LINE.test(line)

export function sourceLine(code: string, parsedLine: number): number {
  const kept = survivingLines(code.split(/\r\n?|\n/))
  const index = kept[Math.min(parsedLine, kept.length) - 1]
  return index === undefined ? parsedLine : index + 1
}

function survivingLines(lines: string[]): number[] {
  const kept: number[] = []
  const lastIsBlank = (): boolean => kept.length > 0 && isBlank(lines[kept[kept.length - 1] ?? 0] ?? '')
  for (let i = frontMatterEnd(lines); i < lines.length; i++) {
    const line = lines[i] ?? ''
    if (COMMENT.test(line)) while (lastIsBlank()) kept.pop()
    else if (kept.length > 0 || !isBlank(line)) kept.push(i)
  }
  return kept
}

function frontMatterEnd(lines: string[]): number {
  if (lines[0]?.trim() !== '---') return 0
  const close = lines.findIndex((line, i) => i > 0 && line.trim() === '---')
  return close > 0 && close < lines.length - 1 ? close + 1 : 0
}
