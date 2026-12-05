// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { defaultWorktreeBranch } from '@shared/worktree-names'
import type { GitInfo } from '../../store/slices/worktree'
import { IsoMark, Plus } from '../icons'
import { Tick } from '../sidebar/menu-glyphs'
import { isComposing } from '../lib/keyboard'
import { onEscape } from '../lib/overlay/escape'
import { branchRows, type BranchChoice } from './branch-pick'

export function BranchList({ git, base, name, pick, onPick, onClose }: {
  git: GitInfo | undefined
  base: string | null
  name: string
  pick: BranchChoice
  onPick: (pick: BranchChoice) => void
  onClose: () => void
}) {
  const [q, setQ] = useState('')
  const [now] = useState(Date.now)
  const [active, setActive] = useState<number | null>(null)
  const { newName, rows } = branchRows(git, q, now)
  const choices: BranchChoice[] = [
    ...(newName === null ? [] : [newName ? { name: newName, existing: false } : null]),
    ...rows.map((r) => ({ name: r.name, existing: true }))
  ]
  const lead = newName === null ? 0 : 1
  const ticked = choices.findIndex((c) => (c?.name ?? null) === (pick?.name ?? null) && !!c?.existing === !!pick?.existing)
  const at = active ?? (q.trim() ? (rows.length ? lead : 0) : Math.max(ticked, 0))
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    ref.current?.querySelector('.kb')?.scrollIntoView({ block: 'nearest' })
  }, [at])

  const key = (e: KeyboardEvent<HTMLInputElement>): void => {
    if (isComposing(e)) return
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      const step = e.key === 'ArrowDown' ? 1 : -1
      setActive((at + step + choices.length) % choices.length)
    } else if (e.key === 'Enter') {
      e.preventDefault()
      e.stopPropagation()
      if (choices.length) onPick(choices[at]!)
    } else if (e.key === 'Escape') onEscape(onClose)(e)
  }

  return (
    <div ref={ref} className="rail-menu ctx-menu wt-br-pop" role="menu" aria-label="Branch" onMouseDown={(e) => e.stopPropagation()}>
      <div className="wbp-find">
        <input
          className="filter-field"
          autoFocus
          spellCheck={false}
          placeholder="Find or name a branch"
          aria-label="Find or name a branch"
          value={q}
          onChange={(e) => {
            setQ(e.target.value)
            setActive(null)
          }}
          onKeyDown={key}
        />
      </div>
      {newName !== null && (
        <button type="button" role="menuitemradio" aria-checked={ticked === 0} className={at === 0 ? 'kb' : undefined} onClick={() => onPick(choices[0]!)}>
          <Plus />
          <span className="nm">
            New branch <code>{newName || defaultWorktreeBranch(name)}</code>
          </span>
          {base && <span className="rm-meta">from {base}</span>}
          <Tick on={ticked === 0} held />
        </button>
      )}
      {rows.length > 0 && <div className="rail-div" />}
      <div className="wbp-list">
        {rows.map((r, n) => {
          const i = lead + n
          return (
            <button
              key={r.name}
              type="button"
              role="menuitemradio"
              aria-checked={i === ticked}
              className={i === at ? 'kb' : undefined}
              onClick={() => onPick({ name: r.name, existing: true })}
            >
              <IsoMark />
              <span className="nm">{r.name}</span>
              <span className="rm-meta">{r.age}</span>
              <Tick on={i === ticked} held />
            </button>
          )
        })}
      </div>
    </div>
  )
}
