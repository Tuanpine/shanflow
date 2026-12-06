// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useState } from 'react'
import { sessionRoot, type BranchInfo, type CodeReviewTarget, type GitCommit } from '@shared/protocol'
import { useStore } from '../../store'

export const COMMITS = 5
const MAX_BRANCHES = 10

export interface Targets {
  base: string
  branches: { name: string; tag?: string }[]
  commits: GitCommit[]
  more: boolean
}

function branchRows(all: BranchInfo[], current: string | null): Targets['branches'] {
  const base = all.find((b) => b.isDefault)?.name
  const rest = all.filter((b) => b.name !== base && b.name !== current)
  const rows = [
    ...(current && current !== base ? [{ name: current, tag: 'current' }] : []),
    ...rest.filter((b) => !b.remote).map((b) => ({ name: b.name })),
    ...rest.filter((b) => b.remote).map((b) => ({ name: b.name, tag: 'fetched' }))
  ]
  return rows.slice(0, MAX_BRANCHES)
}

async function readTargets(sessionId: string, root: string): Promise<Targets> {
  const [all, current, log] = await Promise.all([
    window.api.listBranchesAt(`${root}/.`).catch(() => []),
    window.api.gitBranch(sessionId).catch(() => null),
    window.api.gitLog(sessionId, 0).catch(() => ({ commits: [], more: false }))
  ])
  const base = all.find((b) => b.isDefault)?.name ?? 'main'
  return { base, branches: branchRows(all, current), commits: log.commits, more: log.more }
}

export function useReviewTargets(
  sessionId: string | null,
  open: boolean
): [Targets | null, React.Dispatch<React.SetStateAction<Targets | null>>] {
  const [targets, setTargets] = useState<Targets | null>(null)
  useEffect(() => {
    setTargets(null)
    const session = useStore.getState().sessions.find((x) => x.id === sessionId)
    if (open && session) void readTargets(session.id, sessionRoot(session)).then(setTargets)
  }, [open, sessionId])
  return [targets, setTargets]
}

export function ReviewTargetItems({
  targets,
  files,
  shown,
  onPick,
  onMore
}: {
  targets: Targets
  files: number
  shown: number
  onPick: (t: CodeReviewTarget) => void
  onMore: () => void
}) {
  const commits = targets.commits.slice(0, shown)
  return (
    <>
      <button type="button" role="menuitem" className="cr-mi" onClick={() => onPick({ kind: 'uncommitted' })}>
        <span className="cr-mi-t">Uncommitted changes</span>
        {files > 0 && <span className="cr-mi-d">{files === 1 ? '1 file' : `${files} files`}</span>}
      </button>
      {targets.branches.length > 0 && <div className="cr-mh">A branch · against {targets.base}</div>}
      {targets.branches.map((b) => (
        <button
          key={b.name}
          type="button"
          role="menuitem"
          className="cr-mi"
          onClick={() => onPick({ kind: 'branch', branch: b.name, base: targets.base })}
        >
          <span className="cr-mi-t">{b.name}</span>
          {b.tag && <span className="cr-mi-d">{b.tag}</span>}
        </button>
      ))}
      {commits.length > 0 && <div className="cr-mh">A commit</div>}
      {commits.map((c) => (
        <button
          key={c.hash}
          type="button"
          role="menuitem"
          className="cr-mi"
          onClick={() => onPick({ kind: 'commit', sha: c.hash.slice(0, 7), title: c.subject })}
        >
          <span className="cr-sha">{c.hash.slice(0, 7)}</span>
          <span className="cr-mi-t">{c.subject}</span>
        </button>
      ))}
      {(targets.commits.length > shown || targets.more) && (
        <button type="button" role="menuitem" className="cr-mi more" onClick={onMore}>
          More…
        </button>
      )}
    </>
  )
}
