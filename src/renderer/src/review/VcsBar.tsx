// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { VcsState } from '@shared/protocol'

const BranchIcon = (): React.JSX.Element => (
  <svg fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
    <path d="M6 3v12" />
    <circle cx="6" cy="18" r="2.4" />
    <circle cx="18" cy="6" r="2.4" />
    <path d="M18 9a9 9 0 0 1-9 9" />
  </svg>
)

export function VcsBar({ vcs }: { vcs: VcsState }): React.JSX.Element {
  const n = vcs.unpushed.length
  return (
    <span className="rw-git">
      <span className="git-branch" data-tip="Current branch">
        <BranchIcon />
        {vcs.branch ?? 'detached'}
        {n > 0 && (
          <span className="ahead" data-tip={`${n} unpushed`}>
            ↑{n}
          </span>
        )}
      </span>
    </span>
  )
}
