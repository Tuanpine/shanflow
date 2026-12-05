// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useState } from 'react'
import type { FileVsBranch } from '@shared/protocol'
import { DiffPane, type ReaderPrefs } from '../review/DiffPane'
import type { SideTitle } from '../review/reader/ReaderBar'
import { trace } from '../components/lib/trace'

const log = trace('fileviewer')

export function CompareTitle({ name, branch }: { name: string; branch: string }): React.JSX.Element {
  return (
    <span className="cmp-title">
      <b>{name}</b>
      <span className="vs">
        vs <code>{branch}</code>
      </span>
    </span>
  )
}

function titles(res: Extract<FileVsBranch, { kind: 'diff' }>, branch: string): SideTitle {
  const current = <span className="now">Current</span>
  if (!res.onBranch)
    return {
      base: null,
      current: (
        <span>
          Not on <span className="br">{branch}</span>
        </span>
      )
    }
  return {
    base: (
      <>
        <span className="br">{branch}</span>
        {res.tip && <span className="ref">{res.tip}</span>}
      </>
    ),
    current
  }
}

export function BranchCompare({
  path,
  branch,
  stamp,
  prefs,
  onOpenAt
}: {
  path: string
  branch: string
  stamp?: unknown
  prefs: ReaderPrefs
  onOpenAt?: ((line: number) => void) | undefined
}): React.JSX.Element {
  const [res, setRes] = useState<FileVsBranch | null>(null)
  useEffect(() => {
    let live = true
    window.api
      .diffFileWithBranch(path, branch)
      .then((r) => {
        if (!live) return
        log('compare.load', { kind: r.kind })
        setRes(r)
      })
      .catch((e: unknown) => live && setRes({ kind: 'failed', message: e instanceof Error ? e.message : String(e) }))
    return () => {
      live = false
    }
  }, [path, branch, stamp])

  if (!res) return <div className="review-diff reader empty cmp-body" />
  if (res.kind === 'failed') return <div className="cmp-note">{res.message}</div>
  const f = res.file
  if (res.onBranch && f.additions === 0 && f.deletions === 0 && !f.binary)
    return <div className="cmp-note">No differences from {branch}</div>
  return (
    <DiffPane
      {...prefs}
      sessionId={null}
      selected={f}
      summary={res}
      titles={titles(res, branch)}
      fullText={res.text}
      openFile={onOpenAt ? (_p, line) => onOpenAt(line) : undefined}
    />
  )
}
