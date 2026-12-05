// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { isIP } from 'node:net'
import { homedir } from 'node:os'
import { isAbsolute, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { underAllowedRoot } from '../allowed-root'

export type PageVerdict = { ok: true; url: string } | { ok: false; reason: 'not-local' | 'credentials' | 'unparsable' }

export type WebVerdict =
  | { ok: true; url: string; host: string | null }
  | { ok: false; reason: 'not-web' | 'credentials' | 'unparsable' }

export type Within = (path: string, root: string) => boolean

export const insideRoot: Within = (path, root) => underAllowedRoot(path, [root])

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]'])
const WEB_SCHEMES = new Set(['http:', 'https:'])
const HOST_PORT = /^[^\s/:?#]+:\d+(?:[/?#]|$)/
const SCHEME = /^[a-z][a-z0-9+.-]*:/i

export function webPage(url: string, root: string, within: Within): WebVerdict {
  const parsed = parseUrl(url)
  if (!parsed) return { ok: false, reason: 'unparsable' }
  const local = localOf(parsed, root, within)
  if (local.ok) return { ...local, host: null }
  if (!WEB_SCHEMES.has(parsed.protocol)) return { ok: false, reason: 'not-web' }
  if (parsed.username || parsed.password) return { ok: false, reason: 'credentials' }
  return { ok: true, url: parsed.href, host: parsed.hostname }
}

export function localPage(url: string, root: string, within: Within): PageVerdict {
  const parsed = parseUrl(url)
  return parsed ? localOf(parsed, root, within) : { ok: false, reason: 'unparsable' }
}

export function normalizeAddress(input: string, root: string): string {
  const text = input.trim()
  if (text.startsWith('~/')) return pathToFileURL(join(homedir(), text.slice(2))).href
  if (isAbsolute(text)) return pathToFileURL(text).href
  if (text.startsWith('./') || text.startsWith('../')) return pathToFileURL(resolve(root, text)).href
  if (HOST_PORT.test(text)) return `http://${text}`
  if (!SCHEME.test(text)) return `${plainHttp(text) ? 'http' : 'https'}://${text}`
  return text
}

export function outsideHost(url: string): string | null {
  const u = parseUrl(url)
  return u && WEB_SCHEMES.has(u.protocol) && !isLoopbackHost(u.hostname) ? u.hostname : null
}

export function isLocalOrigin(origin: string): boolean {
  const u = parseUrl(origin)
  return u !== null && WEB_SCHEMES.has(u.protocol) && isLoopbackHost(u.hostname)
}

export function isLoopbackHost(hostname: string): boolean {
  return LOOPBACK_HOSTS.has(hostname) || hostname.endsWith('.localhost')
}

function plainHttp(text: string): boolean {
  const host = parseUrl(`http://${text}`)?.hostname
  return host === undefined || isLoopbackHost(host) || isIP(host.replace(/^\[(.*)\]$/, '$1')) !== 0
}

function localOf(url: URL, root: string, within: Within): PageVerdict {
  if (url.href === 'about:blank') return { ok: true, url: url.href }
  if (WEB_SCHEMES.has(url.protocol)) return loopbackPage(url)
  if (url.protocol === 'file:' && fileInside(url, root, within)) return { ok: true, url: url.href }
  return { ok: false, reason: 'not-local' }
}

function loopbackPage(url: URL): PageVerdict {
  if (!isLoopbackHost(url.hostname)) return { ok: false, reason: 'not-local' }
  if (url.username || url.password) return { ok: false, reason: 'credentials' }
  return { ok: true, url: url.href }
}

function fileInside(url: URL, root: string, within: Within): boolean {
  if (url.host !== '') return false
  try {
    return within(fileURLToPath(url), root)
  } catch {
    return false
  }
}

export function parseUrl(url: string): URL | null {
  try {
    return new URL(url)
  } catch {
    return null
  }
}
