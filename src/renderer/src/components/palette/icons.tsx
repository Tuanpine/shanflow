// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
const PATHS = {
  search: 'M11.5 7a4.5 4.5 0 1 1-9 0a4.5 4.5 0 1 1 9 0M10.5 10.5 14 14',
  waiting: 'M4.5 11V7.5a3.5 3.5 0 0 1 7 0V11l1 1.5h-9zM6.8 14h2.4',
  file: 'M4 2.5h4.5L12 6v7.5H4zM8.5 2.5V6H12',
  scheduled: 'M4 3.5h8A1.5 1.5 0 0 1 13.5 5v7A1.5 1.5 0 0 1 12 13.5H4A1.5 1.5 0 0 1 2.5 12V5A1.5 1.5 0 0 1 4 3.5zM2.5 6.5h11M5.5 2v3M10.5 2v3',
  insights: 'M3.5 13V9M8 13V4M12.5 13V7',
  keys: 'M3 4h10a1.5 1.5 0 0 1 1.5 1.5V11a1.5 1.5 0 0 1-1.5 1.5H3A1.5 1.5 0 0 1 1.5 11V5.5A1.5 1.5 0 0 1 3 4zM4 6.8h.01M6.7 6.8h.01M9.4 6.8h.01M12.1 6.8h.01M5 10h6',
  plus: 'M8 3v10M3 8h10',
  settings: 'M2.5 4.5h6M12 4.5h1.5M2.5 11.5h1.5M7.5 11.5h6M11.8 4.5a1.6 1.6 0 1 1-3.2 0a1.6 1.6 0 1 1 3.2 0M7.4 11.5a1.6 1.6 0 1 1-3.2 0a1.6 1.6 0 1 1 3.2 0',
  recent: 'M13.5 8a5.5 5.5 0 1 1-11 0a5.5 5.5 0 1 1 11 0M8 5v3.2l2 1.3',
  prev: 'M8 13V3M4.5 6.5 8 3l3.5 3.5',
  next: 'M8 3v10M4.5 9.5 8 13l3.5-3.5',
  last: 'M3 5.5h9.5M10 3l2.5 2.5L10 8M13 10.5H3.5M6 8l-2.5 2.5L6 13',
  review: 'M4 2.5h8A1.5 1.5 0 0 1 13.5 4v8a1.5 1.5 0 0 1-1.5 1.5H4A1.5 1.5 0 0 1 2.5 12V4A1.5 1.5 0 0 1 4 2.5zM6.5 2.5v11',
  compact: 'M8 1.8v4M5.8 3.8 8 6l2.2-2.2M8 14.2v-4M5.8 12.2 8 10l2.2 2.2M3 8h10',
  rename: 'M11.5 2.5l2 2L5 13H3v-2l8.5-8.5z',
  move: 'M2 4.5A1 1 0 0 1 3 3.5h3l1.5 1.5H13a1 1 0 0 1 1 1V12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1z',
  del: 'M3 4.5h10M6.4 4.5V3h3.2v1.5M4.8 4.5l.5 9h5.4l.5-9',
  branch: 'M6.25 3.75a1.75 1.75 0 1 1-3.5 0a1.75 1.75 0 1 1 3.5 0M6.25 12.25a1.75 1.75 0 1 1-3.5 0a1.75 1.75 0 1 1 3.5 0M13.25 3.75a1.75 1.75 0 1 1-3.5 0a1.75 1.75 0 1 1 3.5 0M4.5 5.5v5m1.75 1.75H8.5a3 3 0 0 0 3-3V5.5'
} as const

export type PaletteIconName = keyof typeof PATHS

export function PaletteIcon({ name }: { name: PaletteIconName }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  )
}
