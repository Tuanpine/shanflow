// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export type RemoteScheme = 'ssh' | 'https' | 'http' | 'file' | 'other'

export interface ParsedRemote {
  scheme: RemoteScheme
  host: string | null
  port: string | null
  path: string
}

const URL_RE = /^([a-z][a-z0-9+.-]*):\/\/(?:[^@/]*@)?(\[[^\]]+\]|[^/:]+)(?::(\d*))?(\/.*)?$/i
const SCP_RE = /^(?:[^@/]+@)?(\[[^\]]+\]|[^/:]+):(.*)$/

function schemeOf(raw: string): RemoteScheme {
  const s = raw.toLowerCase()
  if (s === 'ssh' || s === 'git+ssh' || s === 'ssh+git') return 'ssh'
  if (s === 'https' || s === 'http') return s
  return 'other'
}

export function parseRemoteUrl(url: string): ParsedRemote {
  const u = url.trim()
  if (/^file:\/\//i.test(u)) return { scheme: 'file', host: null, port: null, path: u.replace(/^file:\/\//i, '') }
  const m = URL_RE.exec(u)
  if (m) return { scheme: schemeOf(m[1]!), host: m[2]!, port: m[3] || null, path: m[4] ?? '/' }
  const scp = SCP_RE.exec(u)
  if (scp && scp[1]!.length > 1 && !u.slice(0, u.indexOf(':')).includes('/')) {
    return { scheme: 'ssh', host: scp[1]!, port: null, path: scp[2]! }
  }
  return { scheme: 'file', host: null, port: null, path: u }
}

export function httpsEquivalent(url: string): string | null {
  const p = parseRemoteUrl(url)
  if (p.scheme !== 'ssh' || !p.host) return null
  const path = p.path.replace(/^\/+/, '').replace(/^~\/?/, '')
  return path ? `https://${p.host}/${path}` : null
}

export const redactUrl = (text: string): string => text.replace(/(https?:\/\/)[^/@\s]+@/gi, '$1')
