// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { stat } from 'fs/promises'
import { join } from 'path'
import type { ChangeType, DiffIgnore } from '@shared/protocol'
import { git, clog } from './git-exec'

export function diffIgnoreFlags(ignore: DiffIgnore = 'none'): string[] {
  const flags: string[] = []
  if (ignore === 'space' || ignore === 'all') flags.push('-w')
  if (ignore === 'blank' || ignore === 'all') flags.push('--ignore-blank-lines')
  return flags
}

async function blobSize(cwd: string, ref: string, path: string): Promise<number> {
  try {
    return parseInt((await git(cwd, ['cat-file', '-s', `${ref}:${path}`])).trim(), 10) || 0
  } catch {
    return 0
  }
}

async function workingSize(cwd: string, path: string): Promise<number> {
  try {
    return (await stat(join(cwd, path))).size
  } catch {
    return 0
  }
}

export async function binarySizeDelta(
  cwd: string,
  entry: { changeType: ChangeType; path: string; oldPath?: string },
  base?: string
): Promise<number> {
  const oldSize =
    entry.changeType === 'A' || entry.changeType === 'N'
      ? 0
      : await blobSize(cwd, base ?? 'HEAD', entry.oldPath ?? entry.path)
  const newSize = entry.changeType === 'D' ? 0 : await workingSize(cwd, entry.path)
  return newSize - oldSize
}

export interface FileDiffOpts {
  base?: string | undefined
  oldPath?: string | undefined
  ignore?: DiffIgnore | undefined
}

export async function fileDiff(
  cwd: string,
  path: string,
  untracked: boolean,
  opts: FileDiffOpts = {}
): Promise<string> {
  const { base, oldPath, ignore } = opts
  const ign = diffIgnoreFlags(ignore)
  try {
    if (untracked) {
      try {
        return await git(cwd, ['diff', ...ign, '--no-index', '--', '/dev/null', path])
      } catch (e) {
        const stdout = (e as { stdout?: unknown }).stdout
        return typeof stdout === 'string' ? stdout : ''
      }
    }
    if (oldPath) return await git(cwd, ['diff', ...ign, '-M', base ?? 'HEAD', '--', oldPath, path])
    return await git(cwd, ['diff', ...ign, base ?? 'HEAD', '--', path])
  } catch (e) {
    clog.debug(`fileDiff failed for ${path}: ${e instanceof Error ? e.message : e}`)
    return ''
  }
}
