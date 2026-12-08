// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { IsoMark } from '../../icons'

export function WorktreeTag({ name, bare }: { name: string | undefined; bare?: boolean }): React.JSX.Element | null {
  if (!name) return null
  const tip = `Worktree ${name}`
  return (
    <span className={`t-wt${bare ? ' bare' : ''}`} data-tip={tip} aria-label={tip}>
      <IsoMark />
      {!bare && <span className="t-wt-name">{name}</span>}
    </span>
  )
}
