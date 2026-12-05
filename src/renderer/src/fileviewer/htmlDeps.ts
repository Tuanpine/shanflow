// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
const SIBLING = /^(?!https?:|\/\/|data:|blob:|mailto:|#)\S/i

const REFS: RegExp[] = [
  /<link\b[^>]*\bhref\s*=\s*["']([^"']+)["']/gi,
  /<script\b[^>]*\bsrc\s*=\s*["']([^"']+)["']/gi,
  /<img\b[^>]*\bsrc\s*=\s*["']([^"']+)["']/gi,
  /\bfetch\s*\(\s*["']([^"']+)["']/gi
]

export function htmlNeedsMultiFile(html: string): boolean {
  for (const re of REFS) {
    re.lastIndex = 0
    let m: RegExpExecArray | null
    while ((m = re.exec(html))) {
      const url = m[1]?.trim()
      if (url && SIBLING.test(url)) return true
    }
  }
  return false
}
