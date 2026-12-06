// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { mkdtemp, readFile, rm, stat, writeFile } from 'fs/promises'
import { tmpdir } from 'os'
import { basename, join } from 'path'
import type { BranchInfo, FileVsBranch } from '@shared/protocol'
import { git, listBranches, repoPathOf, repoRoot } from './git-exec'
import { fileChangeOf } from './diff-parse'
import { fileDiff } from './file-size'

const MAX_TEXT_BYTES = 2 * 1024 * 1024
const FS = '\x1f'
const LIT = ['--literal-pathspecs']

async function remoteOnly(cwd: string, local: Set<string>): Promise<BranchInfo[]> {
  let out = ''
  try {
    out = await git(cwd, [
      'for-each-ref',
      'refs/remotes',
      '--sort=-committerdate',
      '--format=%(refname:short)%1f%(committerdate:unix)%1f%(symref)'
    ])
  } catch {
    return []
  }
  const rows: BranchInfo[] = []
  for (const line of out.split('\n')) {
    const [name = '', unix, symref] = line.split(FS)
    const slash = name.indexOf('/')
    if (slash < 0 || symref?.trim() || local.has(name.slice(slash + 1))) continue
    rows.push({ name, isDefault: false, current: false, lastCommitAt: (parseInt(unix ?? '0', 10) || 0) * 1000, remote: true })
  }
  return rows
}

export async function listBranchesAt(path: string): Promise<BranchInfo[]> {
  const root = await repoRoot(path)
  if (!root) return []
  const local = await listBranches(root)
  return [...local, ...(await remoteOnly(root, new Set(local.map((b) => b.name))))]
}

const stdoutOf = (e: unknown): string => {
  const out = (e as { stdout?: unknown }).stdout
  return typeof out === 'string' ? out : ''
}

async function diffAgainstBranch(root: string, rel: string, path: string, branch: string): Promise<string> {
  const tracked = await git(root, [...LIT, 'ls-files', '--error-unmatch', '--', rel]).then(
    () => true,
    () => false
  )
  if (tracked) return git(root, [...LIT, 'diff', branch, '--', rel]).catch(() => '')
  const dir = await mkdtemp(join(tmpdir(), 'shanflow-cmp-'))
  try {
    const side = join(dir, basename(rel))
    await writeFile(side, await git(root, ['show', `${branch}:${rel}`]))
    return await git(root, ['diff', '--no-index', '--', side, path]).catch(stdoutOf)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

async function currentText(path: string): Promise<string | null> {
  try {
    if ((await stat(path)).size > MAX_TEXT_BYTES) return null
    const text = await readFile(path, 'utf8')
    return text.includes('\0') ? null : text
  } catch {
    return null
  }
}

export async function fileAtRef(cwd: string, ref: string, rel: string): Promise<string | null> {
  try {
    const text = await git(cwd, ['show', `${ref}:./${rel}`])
    return text.length > MAX_TEXT_BYTES || text.includes('\0') ? null : text
  } catch {
    return null
  }
}

export async function diffFileWithBranch(path: string, branch: string): Promise<FileVsBranch> {
  const at = await repoPathOf(path)
  if (!at) return { kind: 'failed', message: 'Not in a git repository' }
  const { root, rel } = at
  let tip = ''
  try {
    tip = (await git(root, ['rev-parse', '--short', '--verify', '--quiet', `${branch}^{commit}`])).trim()
  } catch {
    return { kind: 'failed', message: `No branch named ${branch}` }
  }
  const onBranch = await git(root, ['cat-file', '-e', `${branch}:${rel}`]).then(
    () => true,
    () => false
  )
  const raw = onBranch ? await diffAgainstBranch(root, rel, path, branch) : await fileDiff(root, rel, true)
  const file = fileChangeOf(rel, onBranch ? 'M' : 'A', raw)
  return { kind: 'diff', file, tip, onBranch, text: file.binary ? null : await currentText(path) }
}
