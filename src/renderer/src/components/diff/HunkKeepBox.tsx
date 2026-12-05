// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export interface HunkKeep {
  isOut: (hunkIndex: number) => boolean
  toggle: (hunkIndex: number) => void
}

export function hunkOrdinals<T>(rows: T[], isHunk: (r: T) => boolean): number[] {
  const out: number[] = []
  let ord = -1
  for (const r of rows) {
    if (isHunk(r)) ord++
    out.push(ord)
  }
  return out
}

export function HunkKeepBox({ out, onToggle }: { out: boolean; onToggle: () => void }): React.JSX.Element {
  const on = !out
  const act = (): void => onToggle()
  return (
    <span
      className={`keep hk${on ? ' on' : ''}`}
      role="checkbox"
      aria-checked={on}
      data-tip="Include hunk"
      aria-label="Include this hunk in commit"
      tabIndex={0}
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation()
        act()
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          e.stopPropagation()
          act()
        }
      }}
    >
      <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth={2.2}>
        <path d="M2 6.5L4.8 9 10 3.5" />
      </svg>
    </span>
  )
}
