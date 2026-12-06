// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { createContext, useContext } from 'react'
import type { FileMark } from './findings'

export const FindingMarks = createContext<ReadonlyMap<string, FileMark> | undefined>(undefined)

export function FindingGlyph({ fixing }: { fixing?: boolean }) {
  return (
    <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth={1.6} aria-hidden="true">
      <circle cx="6" cy="6" r="4.6" />
      {fixing && <path d="M6 3.6V6l1.6 1.1" />}
    </svg>
  )
}

export function FindingCount({ path }: { path: string }) {
  const m = useContext(FindingMarks)?.get(path)
  if (!m) return null
  if (!m.open)
    return (
      <span className="crc-fnd fixing" data-tip="Being fixed">
        <FindingGlyph fixing />
      </span>
    )
  return (
    <span className="crc-fnd" data-tip={m.open === 1 ? '1 open finding' : `${m.open} open findings`}>
      <FindingGlyph />
      {m.open}
    </span>
  )
}
