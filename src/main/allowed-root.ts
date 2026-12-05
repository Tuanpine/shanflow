// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { existsSync, readFileSync, realpathSync } from 'fs'
import { resolve, sep, join, dirname } from 'path'
import { homedir } from 'os'
import { imageMime } from '@shared/file-lang'
import { isSharePath } from '@shared/share-path'
import type { ProjectStore } from './ports'

export function viewerRoots(store: ProjectStore): string[] {
  return [join(homedir(), '.claude'), ...store.listProjects().map((p) => p.path)]
}

export function canonicalPath(p: string): string {
  const abs = resolve(p)
  try {
    return realpathSync.native(abs)
  } catch {
    const parent = dirname(abs)
    if (parent === abs) return abs
    return join(canonicalPath(parent), abs.slice(parent.length + 1))
  }
}

export function underAllowedRoot(p: string, roots: string[]): boolean {
  if (isSharePath(p)) return false
  const rp = canonicalPath(p)
  return roots.some((root) => {
    const rr = canonicalPath(root)
    return rp === rr || rp.startsWith(rr + sep)
  })
}

function imageType(p: string): string | null {
  return imageMime(p) ?? (/\.svg$/i.test(p) ? 'image/svg+xml' : null)
}

export function readImageData(p: string): string | null {
  try {
    const mime = imageType(p)
    if (!mime || isSharePath(p) || !existsSync(p)) return null
    return `data:${mime};base64,${readFileSync(p).toString('base64')}`
  } catch {
    return null
  }
}
