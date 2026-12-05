// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { RosterGlyph } from './presence'

export function StatusGlyph({ glyph }: { glyph: RosterGlyph }) {
  return (
    <span className={`s-dot ${glyph}`}>
      {glyph === 'perm' && (
        <svg viewBox="0 0 14 14" aria-hidden="true">
          <path d="M7 1.8 11.5 3.6V7.3C11.5 9.9 9.5 11.9 7 12.7 4.5 11.9 2.5 9.9 2.5 7.3V3.6Z" />
        </svg>
      )}
      {glyph === 'ask' && (
        <svg viewBox="0 0 14 14" aria-hidden="true">
          <path d="M3.6 2.6H10.4A2 2 0 0 1 12.4 4.6V7.4A2 2 0 0 1 10.4 9.4H6.4L3.4 11.8V9.4A2 2 0 0 1 1.6 7.4V4.6A2 2 0 0 1 3.6 2.6Z" />
        </svg>
      )}
    </span>
  )
}
