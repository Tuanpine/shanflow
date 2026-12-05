// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { basename, dirname } from 'path'
import type { ChangeType, DiffLine, FileChange } from '@shared/protocol'

const MAX_DIFF_LINES = 600

export function parseUnifiedDiff(text: string): {
  hunks: DiffLine[]
  additions: number
  deletions: number
  truncated: boolean
} {
  const lines = text.split('\n')
  if (lines[lines.length - 1] === '') lines.pop()
  const hunks: DiffLine[] = []
  let additions = 0
  let deletions = 0
  let oldNo = 0
  let newNo = 0
  let started = false
  let truncated = false

  const render = (l: DiffLine): void => {
    if (truncated) return
    hunks.push(l)
    if (hunks.length > MAX_DIFF_LINES) {
      hunks.push({ type: 'hunk', text: '@@ … diff truncated @@' })
      truncated = true
    }
  }

  for (const line of lines) {
    if (line.startsWith('@@')) {
      started = true
      const m = /@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/.exec(line)
      if (m) {
        oldNo = parseInt(m[1] ?? '0', 10)
        newNo = parseInt(m[2] ?? '0', 10)
      }
      if (!truncated) hunks.push({ type: 'hunk', text: line })
      continue
    }
    if (!started) continue
    if (line.startsWith('\\')) continue

    if (line.startsWith('+')) {
      render({ type: 'add', newNo, text: line.slice(1) })
      newNo++
      additions++
    } else if (line.startsWith('-')) {
      render({ type: 'del', oldNo, text: line.slice(1) })
      oldNo++
      deletions++
    } else {
      render({ type: 'ctx', oldNo, newNo, text: line.slice(1) })
      oldNo++
      newNo++
    }
  }
  return { hunks, additions, deletions, truncated }
}

export function classifyStatus(code: string): ChangeType {
  if (code.includes('?')) return 'N'
  if (code.includes('R')) return 'R'
  if (code.includes('A')) return 'A'
  if (code.includes('D')) return 'D'
  return 'M'
}

export function isBinaryDiff(raw: string): boolean {
  return /^Binary files .* differ$/m.test(raw) || raw.includes('GIT binary patch')
}

export function fileChangeOf(path: string, changeType: ChangeType, raw: string, oldPath?: string): FileChange {
  const { hunks, additions, deletions, truncated } = parseUnifiedDiff(raw)
  const dir = dirname(path)
  return {
    path,
    fileName: basename(path),
    dir: dir === '.' ? '' : `${dir}/`,
    changeType,
    ...(oldPath ? { oldPath } : {}),
    additions,
    deletions,
    ...(isBinaryDiff(raw) ? { binary: true } : {}),
    ...(truncated ? { truncated: true } : {}),
    hunks
  }
}
