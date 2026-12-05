// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { defaultUrlTransform, type UrlTransform } from 'react-markdown'
import { isSharePath } from '@shared/share-path'
import { isWebLink } from '../../browser/routeLink'

export type MdUrl = { kind: 'file'; path: string; line?: number } | { kind: 'web' | 'anchor' | 'other' }

const SCHEME = /^[a-z][a-z0-9+.-]*:/i
const WINDOWS_DRIVE = /^[a-z]:(?:[\\/]|%5c)/i
const NAME_LINE = /^[^\s:/\\]+\.\w+:\d+(?::\d+)?$/
const LINE_SUFFIX = /(?:#L(\d+)(?:-L?\d+)?|:(\d+)(?::\d+)?)$/

const decode = (s: string): string => {
  try {
    return decodeURIComponent(s)
  } catch {
    return s
  }
}

function fileUrlPath(url: string): string | null {
  const rest = url.replace(/^file:\/\/(?:localhost)?/i, '')
  return rest.startsWith('/') ? rest.replace(/^\/([a-z]:)/i, '$1') : null
}

function localPath(raw: string): string | null {
  if (/^file:/i.test(raw)) return fileUrlPath(raw)
  return SCHEME.test(raw) && !WINDOWS_DRIVE.test(raw) && !NAME_LINE.test(raw) ? null : raw
}

function fileTarget(local: string): MdUrl {
  const m = LINE_SUFFIX.exec(local)
  const path = decode((m ? local.slice(0, m.index) : local).replace(/#[^\\/]*$/, ''))
  if (isSharePath(path)) return { kind: 'other' }
  return m ? { kind: 'file', path, line: Number(m[1] ?? m[2]) } : { kind: 'file', path }
}

export function classifyMdUrl(url: string): MdUrl {
  const raw = url.trim()
  if (!raw) return { kind: 'other' }
  if (raw.startsWith('#')) return { kind: 'anchor' }
  if (isWebLink(raw)) return { kind: 'web' }
  const local = localPath(raw)
  return local === null ? { kind: 'other' } : fileTarget(local)
}

export const keepFileUrls: UrlTransform = (url) => (classifyMdUrl(url).kind === 'file' ? url : defaultUrlTransform(url))
