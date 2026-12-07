// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { execFile, type ExecFileOptionsWithBufferEncoding } from 'child_process'
import { promisify } from 'util'
import type { ChangePick } from '@shared/protocol'
import { assertGit } from './git-available'

const exec = promisify(execFile)

interface Hunk {
  oldStart: number
  oldCount: number
  newStart: number
  newCount: number
}

type PartialPick = ChangePick & { changes: number[] }

interface HeadEntry {
  mode: string
  blob: string
  fullPath: string
}

async function gitBytes(cwd: string, args: string[], indexFile?: string, input?: Buffer): Promise<Buffer> {
  assertGit()
  const opts: ExecFileOptionsWithBufferEncoding = {
    cwd,
    encoding: 'buffer',
    maxBuffer: 64 * 1024 * 1024,
    ...(indexFile ? { env: { ...process.env, GIT_INDEX_FILE: indexFile } } : {})
  }
  const run = exec('git', args, opts)
  if (input) {
    run.child.stdin?.on('error', () => {})
    run.child.stdin?.end(input)
  }
  return (await run).stdout
}

const gitText = async (cwd: string, args: string[]): Promise<string> => (await gitBytes(cwd, args)).toString()

async function headEntry(cwd: string, baseRef: string, path: string): Promise<HeadEntry> {
  const out = await gitText(cwd, ['ls-tree', '-z', '--full-name', baseRef, '--', path])
  const m = /^(\d+) blob ([0-9a-f]+)\t([^\0]+)\0/.exec(out)
  if (!m) throw new Error(`${path} is new — commit it whole`)
  if (!m[1]!.startsWith('100')) throw new Error(`${path} isn't a plain file — commit it whole`)
  return { mode: m[1]!, blob: m[2]!, fullPath: m[3]! }
}

async function changeHunks(cwd: string, baseRef: string, path: string): Promise<Hunk[]> {
  const diff = await gitText(cwd, [
    'diff', '-U0', '--inter-hunk-context=0', '--no-color', '--no-ext-diff', '--no-textconv', baseRef, '--', path
  ])
  if (/^Binary files /m.test(diff)) throw new Error(`${path} is binary — commit it whole`)
  if (/^deleted file mode /m.test(diff)) throw new Error(`${path} is deleted — commit it whole`)
  return [...diff.matchAll(/^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/gm)].map((m) => ({
    oldStart: Number(m[1]),
    oldCount: m[2] === undefined ? 1 : Number(m[2]),
    newStart: Number(m[3]),
    newCount: m[4] === undefined ? 1 : Number(m[4])
  }))
}

function pickedChanges(pick: PartialPick, count: number): Set<number> {
  if (pick.changes.length === 0) throw new Error(`No changes picked in ${pick.path}`)
  const outOfRange = pick.changes.some((i) => !Number.isInteger(i) || i < 0 || i >= count)
  if (outOfRange || (pick.total !== undefined && pick.total !== count)) {
    throw new Error(`${pick.path} changed since you picked — reopen and re-pick`)
  }
  return new Set(pick.changes)
}

function splitLines(buf: Buffer): Buffer[] {
  const lines: Buffer[] = []
  let start = 0
  while (start < buf.length) {
    const nl = buf.indexOf(0x0a, start)
    const end = nl === -1 ? buf.length : nl + 1
    lines.push(buf.subarray(start, end))
    start = end
  }
  return lines
}

function spliceChanges(oldLines: Buffer[], newLines: Buffer[], hunks: Hunk[], picked: Set<number>): Buffer {
  const runs: Buffer[][] = []
  let pos = 0
  hunks.forEach((h, i) => {
    const start = h.oldCount === 0 ? h.oldStart : h.oldStart - 1
    runs.push(oldLines.slice(pos, start))
    if (picked.has(i)) runs.push(newLines.slice(h.newStart - 1, h.newStart - 1 + h.newCount))
    else runs.push(oldLines.slice(start, start + h.oldCount))
    pos = start + h.oldCount
  })
  runs.push(oldLines.slice(pos))
  return Buffer.concat(runs.flat())
}

async function stagePartial(cwd: string, indexFile: string, baseRef: string, pick: PartialPick): Promise<void> {
  const head = await headEntry(cwd, baseRef, pick.path)
  const hunks = await changeHunks(cwd, baseRef, pick.path)
  const picked = pickedChanges(pick, hunks.length)
  const worktreeBlob = (await gitText(cwd, ['hash-object', '-w', '--', pick.path])).trim()
  const [oldBytes, newBytes] = await Promise.all([
    gitBytes(cwd, ['cat-file', 'blob', head.blob]),
    gitBytes(cwd, ['cat-file', 'blob', worktreeBlob])
  ])
  const oldLines = splitLines(oldBytes)
  const newLines = splitLines(newBytes)
  if (!spliceChanges(oldLines, newLines, hunks, new Set(hunks.keys())).equals(newBytes)) {
    throw new Error(`${pick.path} changed while committing — try again`)
  }
  const result = spliceChanges(oldLines, newLines, hunks, picked)
  const sha = (await gitBytes(cwd, ['hash-object', '-w', '--stdin', '--no-filters'], undefined, result))
    .toString()
    .trim()
  await gitBytes(cwd, ['update-index', '--cacheinfo', `${head.mode},${sha},${head.fullPath}`], indexFile)
}

export async function stagePick(cwd: string, indexFile: string, baseRef: string | null, pick: ChangePick): Promise<void> {
  const { changes } = pick
  if (changes === 'all') {
    await gitBytes(cwd, ['add', '--', pick.path], indexFile)
    return
  }
  if (!baseRef) throw new Error(`${pick.path} is new — commit it whole`)
  await stagePartial(cwd, indexFile, baseRef, { ...pick, changes })
}
