// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { IsoMark } from '../icons'
import { branchNamesWorktree } from '@shared/worktree-names'

export function WorktreeMakingRow({ name, branch }: { name: string; branch: string }) {
  return (
    <div className="group-h wt-head wt-making" role="treeitem" aria-level={2} aria-busy="true">
      <IsoMark className="gicon" />
      <span className="gname">{name}</span>
      {!branchNamesWorktree(branch, name) && <span className="wt-br">{branch}</span>}
      <span className="wt-spin" aria-hidden="true" />
    </div>
  )
}
