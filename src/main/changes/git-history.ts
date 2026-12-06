// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { BranchChanges, ChangesSummary, ChangeType, FileChange, GitCommit, GitLogPage } from '@shared/protocol'
import { clog, git, isGitRepo, repoPathOf } from './git-exec'
import { fileChangeOf } from './diff-parse'

export const LOG_PAGE = 50
const EMPTY_TREE: Record<string, string> = {
  sha1: '4b825dc642cb6eb9a060e54bf8d69288fbee4904',
  sha256: '6ef19b41225c5369f1c104d45d8d85efa9b057b53b14b4b9b939dd74decc5321'
}
const FS = '\x1f'
const RS = '\x1e'
const QP = ['-c', 'core.quotePath=false', '--literal-pathspecs']

function changeTypeOf(letter: string): ChangeType {
  if (letter === 'A') return 'A'
  if (letter === 'D') return 'D'
  if (letter === 'R') return 'R'
  return 'M'
}

function fileAt(nameStatus: string): { path?: string | undefined; oldPath?: string | undefined } {
  const line = nameStatus.split('\n').find((l) => /^[A-Z]\d*\t/.test(l))
  if (!line) return {}
  const [status = '', a, b] = line.split('\t')
  return status.startsWith('R') || status.startsWith('C') ? { path: b, oldPath: a } : { path: a }
}

function parseCommit(record: string, withFile: boolean): GitCommit | null {
  const [hash, parents, author, at, subject, body, rest] = record.split(FS)
  if (!hash) return null
  const file = withFile && rest ? fileAt(rest) : {}
  return {
    hash: hash.trim(),
    parent: parents?.trim().split(' ')[0] || null,
    subject: subject ?? '',
    body: (body ?? '').trim(),
    author: author ?? '',
    at: (parseInt(at ?? '0', 10) || 0) * 1000,
    ...(file.path ? { path: file.path } : {}),
    ...(file.oldPath && file.oldPath !== file.path ? { oldPath: file.oldPath } : {})
  }
}

export async function gitLog(cwd: string, opts: { path?: string | undefined; skip: number }): Promise<GitLogPage> {
  if (!(await isGitRepo(cwd))) return { commits: [], more: false }
  const format = `--format=${RS}%H${FS}%P${FS}%an${FS}%at${FS}%s${FS}%b${FS}`
  const page = opts.path
    ? ['--follow', '--name-status', '-M', '-n', String(opts.skip + LOG_PAGE + 1)]
    : [`--skip=${opts.skip}`, '-n', String(LOG_PAGE + 1)]
  const args = [...QP, 'log', format, ...page, 'HEAD']
  let out = ''
  try {
    out = await git(cwd, opts.path ? [...args, '--', opts.path] : args)
  } catch (e) {
    clog.debug(`git log failed in ${cwd}: ${e instanceof Error ? e.message : e}`)
    return { commits: [], more: false }
  }
  const all = out
    .split(RS)
    .map((r) => parseCommit(r, !!opts.path))
    .filter((c): c is GitCommit => c != null)
  const commits = opts.path ? all.slice(opts.skip) : all
  return { commits: commits.slice(0, LOG_PAGE), more: commits.length > LOG_PAGE }
}

async function parentOf(cwd: string, hash: string): Promise<string> {
  try {
    return (await git(cwd, ['rev-parse', '--verify', '--quiet', `${hash}^1`])).trim()
  } catch {
    const format = (await git(cwd, ['rev-parse', '--show-object-format']).catch(() => 'sha1')).trim()
    return EMPTY_TREE[format] ?? EMPTY_TREE.sha1!
  }
}

function chunkKey(chunk: string): string | null {
  const m =
    /^rename to (.+)$/m.exec(chunk) ??
    /^\+\+\+ b\/(.+)$/m.exec(chunk) ??
    /^--- a\/(.+)$/m.exec(chunk) ??
    /^diff --git a\/(.+) b\/\1$/m.exec(chunk)
  return m?.[1] ?? null
}

interface CommitEntry {
  letter: string
  path: string
  oldPath?: string
}

function parseNameStatus(raw: string): CommitEntry[] {
  const fields = raw.split('\0').filter((f) => f.length > 0)
  const entries: CommitEntry[] = []
  for (let i = 0; i < fields.length; ) {
    const letter = (fields[i++] ?? '')[0] ?? 'M'
    const two = letter === 'R' || letter === 'C'
    const from = two ? fields[i++] : undefined
    const path = fields[i++] ?? ''
    entries.push(from ? { letter, path, oldPath: from } : { letter, path })
  }
  return entries
}

function chunksByPath(raw: string): Map<string, string> {
  const byPath = new Map<string, string>()
  for (const chunk of raw.split(/^(?=diff --git )/m)) {
    const key = chunkKey(chunk)
    if (key != null) byPath.set(key, chunk)
  }
  return byPath
}

function summaryOf(files: FileChange[]): ChangesSummary {
  return {
    files,
    additions: files.reduce((n, f) => n + f.additions, 0),
    deletions: files.reduce((n, f) => n + f.deletions, 0),
    isGit: true
  }
}

export async function commitChanges(cwd: string, hash: string): Promise<ChangesSummary> {
  if (!(await isGitRepo(cwd))) return { files: [], additions: 0, deletions: 0, isGit: false }
  return rangeChanges(cwd, await parentOf(cwd, hash), hash)
}

async function rangeChanges(cwd: string, from: string, to: string): Promise<ChangesSummary> {
  try {
    const entries = parseNameStatus(await git(cwd, [...QP, 'diff', '--name-status', '-z', '-M', from, to]))
    const byPath = chunksByPath(await git(cwd, [...QP, 'diff', '-M', from, to]))
    const files: FileChange[] = []
    for (const e of entries) {
      const one = byPath.get(e.path) ?? (await git(cwd, [...QP, 'diff', '-M', from, to, '--', ...(e.oldPath ? [e.oldPath] : []), e.path]).catch(() => ''))
      files.push(fileChangeOf(e.path, changeTypeOf(e.letter), one, e.oldPath))
    }
    return summaryOf(files)
  } catch (e) {
    clog.warn(`diff failed in ${cwd} for ${from}..${to}: ${e instanceof Error ? e.message : e}`)
    return summaryOf([])
  }
}

async function commitOf(cwd: string, ref: string): Promise<string | null> {
  return (await git(cwd, ['rev-parse', '--verify', '--quiet', `${ref}^{commit}`]).catch(() => '')).trim() || null
}

export async function branchTipChanges(cwd: string, branch: string, base: string): Promise<BranchChanges> {
  const empty = summaryOf([])
  if (!(await isGitRepo(cwd))) return { summary: { ...empty, isGit: false }, base, mergeBase: null, reason: 'unknown-ref' }
  const [tip, baseSha] = await Promise.all([commitOf(cwd, branch), commitOf(cwd, base)])
  if (!tip || !baseSha) return { summary: empty, base, mergeBase: null, reason: 'unknown-ref' }
  const mergeBase = (await git(cwd, ['merge-base', baseSha, tip]).catch(() => '')).trim()
  if (!mergeBase) return { summary: empty, base, mergeBase: null, reason: 'no-merge-base' }
  return { summary: await rangeChanges(cwd, mergeBase, tip), base, mergeBase }
}

export async function fileLog(path: string, skip: number): Promise<GitLogPage> {
  const at = await repoPathOf(path)
  return at ? gitLog(at.root, { path: at.rel, skip }) : { commits: [], more: false }
}
