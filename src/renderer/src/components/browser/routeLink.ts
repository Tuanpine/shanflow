// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]'])

function webUrl(href: string): URL | null {
  try {
    const u = new URL(href)
    return u.protocol === 'http:' || u.protocol === 'https:' ? u : null
  } catch {
    return null
  }
}

export function isWebLink(href: string): boolean {
  return webUrl(href) !== null
}

export function routesToBrowser(href: string): boolean {
  const u = webUrl(href)
  return !!u && (LOOPBACK_HOSTS.has(u.hostname) || u.hostname.endsWith('.localhost'))
}
