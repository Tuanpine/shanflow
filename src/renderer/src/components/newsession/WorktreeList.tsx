// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useState } from 'react'
import type { WorktreeEntry } from '@shared/protocol'
import { ChevronDown, WorktreeGlyph } from '../icons'
import { ListHead, NoMatch, filterHit } from './ListHead'

const SHOWN = 3

interface Props {
  worktrees: WorktreeEntry[]
  pickedPath: string | null
  onPick(w: WorktreeEntry): void
  query: string
  onQuery(query: string): void
}

export function WorktreeList({ worktrees, pickedPath, onPick, query, onQuery }: Props) {
  const [all, setAll] = useState(false)
  if (worktrees.length === 0) return null
  const rows = worktrees.filter((w) => filterHit(query, w.name))
  const shown = all || query.trim() ? rows : rows.filter((w, i) => i < SHOWN || w.path === pickedPath)
  const hidden = rows.length - shown.length
  return (
    <>
      <ListHead label="Existing worktrees" plural="worktrees" rows={worktrees.length} query={query} onQuery={onQuery} />
      <div className="wt-list">
        {shown.map((w) => (
          <button
            key={w.path}
            className="m-row"
            role="menuitemradio"
            aria-checked={w.path === pickedPath}
            data-tip={w.path}
            onClick={() => onPick(w)}
          >
            <span className="nm">
              <WorktreeGlyph className="bg" />
              <span className="wn">{w.name}</span>
              <span className="val">{w.branch}</span>
            </span>
          </button>
        ))}
        {rows.length === 0 && <NoMatch noun="worktree" query={query} />}
        {hidden > 0 && (
          <button className="m-row wt-more" onClick={() => setAll(true)}>
            <span className="nm">
              <ChevronDown className="bg" />
              Show {hidden} more
            </span>
          </button>
        )}
      </div>
    </>
  )
}
