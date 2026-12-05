// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ReactNode } from 'react'
import type { AsideLookupKind } from '@shared/protocol'

export const ForkGlyph = () => (
  <svg className="fk" viewBox="0 0 16 16" strokeWidth="1.5" aria-hidden="true">
    <path d="M3 3v5a3 3 0 003 3h7" />
    <path d="M10 8l3 3-3 3" />
  </svg>
)

export const PlusGlyph = () => (
  <svg viewBox="0 0 16 16" strokeWidth="1.5" aria-hidden="true">
    <path d="M8 3.5v9M3.5 8h9" />
  </svg>
)

export const MsgGlyph = () => (
  <svg viewBox="0 0 16 16" strokeWidth="1.4" aria-hidden="true">
    <path d="M14 9.6a1.4 1.4 0 0 1-1.4 1.4H5.2L2.4 13.7V4a1.4 1.4 0 0 1 1.4-1.4h8.8A1.4 1.4 0 0 1 14 4z" />
  </svg>
)

export const LockGlyph = () => (
  <svg viewBox="0 0 16 16" strokeWidth="1.5" aria-hidden="true">
    <rect x="3.5" y="7" width="9" height="6.3" rx="1.4" />
    <path d="M5.6 7V5.2a2.4 2.4 0 014.8 0V7" />
  </svg>
)

export const MagnifyGlyph = () => (
  <svg viewBox="0 0 16 16" fill="none" strokeWidth="1.5" aria-hidden="true">
    <circle cx="7" cy="7" r="4.3" />
    <path d="M10.3 10.3L14 14" />
    <path d="M7 5.2v3.6M5.2 7h3.6" />
  </svg>
)

const LOOKUP_PATHS: Record<AsideLookupKind, ReactNode> = {
  file: (
    <>
      <path d="M4 1.8h5.2L12.5 5v9.2H4z" />
      <path d="M9 1.8V5h3.5" />
    </>
  ),
  search: (
    <>
      <circle cx="7" cy="7" r="4.3" />
      <path d="M10.3 10.3L14 14" />
    </>
  ),
  site: (
    <>
      <circle cx="8" cy="8" r="6.2" />
      <path d="M1.8 8h12.4M8 1.8c1.9 2 1.9 10.4 0 12.4M8 1.8c-1.9 2-1.9 10.4 0 12.4" />
    </>
  )
}

export const LookupGlyph = ({ kind }: { kind: AsideLookupKind }) => (
  <svg viewBox="0 0 16 16" strokeWidth="1.4" aria-hidden="true">
    {LOOKUP_PATHS[kind]}
  </svg>
)
