// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { FilesWorktree } from '@shared/protocol'
import { IsoMark } from '../components/icons'

export function FilesRootLabel({ name, worktree }: { name: string; worktree: FilesWorktree | undefined }): React.JSX.Element {
  if (!worktree) return <span className="fvr-root">{name}/</span>
  const tip = `Worktree ${worktree.name}${worktree.branch ? ` · branch ${worktree.branch}` : ''}`
  return (
    <span className="fvr-root fvr-wt" data-tip={tip} aria-label={tip}>
      <IsoMark />
      <span className="fvr-wt-name">{worktree.name}/</span>
    </span>
  )
}
