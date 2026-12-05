// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export function displayUrl(raw: string): string | undefined {
  try {
    const u = new URL(raw)
    return u.origin === 'null' ? undefined : u.origin + (u.pathname === '/' ? '' : u.pathname)
  } catch {
    return undefined
  }
}

const URL_IN_TEXT = /\b[a-z][a-z0-9+.-]*:\/\/\S+/gi
const TRAILING = /[)\]}>"'.,;:!?]*$/

function scrubSpan(span: string): string {
  const start = span.indexOf('//') + 2
  const end = span.slice(start).search(/[/?#]/)
  const authority = end < 0 ? span.slice(start) : span.slice(start, start + end)
  const rest = end < 0 ? '' : span.slice(start + end)
  const query = rest.search(/[?#]/)
  return span.slice(0, start) + authority.slice(authority.lastIndexOf('@') + 1) + (query < 0 ? rest : rest.slice(0, query))
}

export function scrubUrls(text: string): string {
  return text.replace(URL_IN_TEXT, (match) => {
    const tail = TRAILING.exec(match)?.[0] ?? ''
    return scrubSpan(match.slice(0, match.length - tail.length)) + tail
  })
}
