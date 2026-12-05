// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { basename, resolve } from 'node:path'
import type { AsideLookup } from '@shared/protocol'
import type { CommandAction } from './server/protocol/v2/CommandAction'
import type { ThreadItem } from './server/protocol/v2/ThreadItem'

type Found = Pick<AsideLookup, 'kind' | 'label' | 'target'>

function hostOf(url: string): string | null {
  try {
    return new URL(url).hostname.toLowerCase() || null
  } catch {
    return null
  }
}

function fileOf(action: CommandAction, cwd: string): Found | null {
  switch (action.type) {
    case 'read':
      return { kind: 'file', label: action.name || basename(action.path), target: resolve(cwd, action.path) }
    case 'listFiles':
      return { kind: 'file', label: action.path ?? '.', target: resolve(cwd, action.path ?? '.') }
    case 'search':
      return { kind: 'file', label: action.query ?? action.path ?? '.', target: resolve(cwd, action.path ?? '.') }
    default:
      return null
  }
}

function webOf(item: Extract<ThreadItem, { type: 'webSearch' }>): Found | null {
  const a = item.action
  if (!a || a.type === 'search') return item.query ? { kind: 'search', label: 'web search', target: item.query } : null
  const url = a.type === 'other' ? null : a.url
  const host = url ? hostOf(url) : null
  return host ? { kind: 'site', label: host, target: url! } : null
}

export function lookupsOf(item: ThreadItem, state: AsideLookup['state']): AsideLookup[] {
  if (item.type === 'webSearch') {
    const found = webOf(item)
    return found ? [{ id: item.id, ...found, state }] : []
  }
  if (item.type !== 'commandExecution') return []
  return item.commandActions.flatMap((action, i) => {
    const found = fileOf(action, item.cwd)
    return found ? [{ id: `${item.id}:${i}`, ...found, state }] : []
  })
}
