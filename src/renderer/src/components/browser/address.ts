// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { BrowserPage } from '@shared/protocol'

export interface AddressParts {
  host: string
  path: string
}

export function addressParts(url: string): AddressParts {
  let u: URL
  try {
    u = new URL(url)
  } catch {
    return { host: url, path: '' }
  }
  if (u.protocol === 'file:') return { host: decodeURIComponent(u.pathname), path: '' }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return { host: url, path: '' }
  const path = `${u.pathname}${u.search}${u.hash}`
  return { host: u.host, path: path === '/' ? '' : path }
}

export function addressText(url: string): string {
  const { host, path } = addressParts(url)
  return host + path
}

export function pageTitle(page: BrowserPage): string {
  return page.title || addressText(page.url) || 'New page'
}

export function fileUrlPath(url: string): string | null {
  if (!url.startsWith('file:')) return null
  const path = decodeURIComponent(new URL(url).pathname)
  return /^\/[A-Za-z]:\//.test(path) ? path.slice(1) : path
}
