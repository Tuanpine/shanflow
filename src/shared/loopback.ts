// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
const ANSI = /\x1b\[[0-9;?]*[ -/]*[@-~]/g
const LOOPBACK = /\bhttps?:\/\/(?:localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1?\]|[\w-]+\.localhost)(?::\d{1,5})?(?:\/[^\s'"`<>()[\]]*)?/gi
const WILDCARD_HOSTS = new Set(['0.0.0.0', '[::]'])

export function loopbackUrls(text: string): URL[] {
  const out: URL[] = []
  for (const m of text.replace(ANSI, '').matchAll(LOOPBACK)) {
    const url = parseUrl(m[0].replace(/[.,;:!?]+$/, ''))
    if (!url) continue
    if (WILDCARD_HOSTS.has(url.hostname)) url.hostname = 'localhost'
    out.push(url)
  }
  return out
}

const PRINTED_PORT = /\bport\s*[:=]?\s*(\d{2,5})(?=\D)/i

export function servedUrl(text: string): URL | null {
  const url = loopbackUrls(text)[0]
  if (url) return url
  const port = PRINTED_PORT.exec(text.replace(ANSI, ''))?.[1]
  return port && Number(port) <= 65535 ? parseUrl(`http://localhost:${port}/`) : null
}

export function parseUrl(url: string): URL | null {
  try {
    return new URL(url)
  } catch {
    return null
  }
}
