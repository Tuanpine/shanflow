// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export function FileGlyph(): React.JSX.Element {
  return (
    <svg viewBox="0 0 24 24" strokeWidth="1.8" aria-hidden="true">
      <path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" />
      <path d="M14 2v4a2 2 0 0 0 2 2h4" />
    </svg>
  )
}

export function FolderGlyph(): React.JSX.Element {
  return (
    <svg viewBox="0 0 24 24" strokeWidth="1.8" aria-hidden="true">
      <path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z" />
    </svg>
  )
}

export function GlobeGlyph(): React.JSX.Element {
  return (
    <svg viewBox="0 0 24 24" strokeWidth="1.8" aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20" />
      <path d="M2 12h20" />
    </svg>
  )
}

export function SearchGlyph(): React.JSX.Element {
  return (
    <svg viewBox="0 0 24 24" strokeWidth="2" aria-hidden="true">
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  )
}

export function DownloadGlyph(): React.JSX.Element {
  return (
    <svg viewBox="0 0 24 24" strokeWidth="1.8" aria-hidden="true">
      <path d="M12 15V3" />
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <path d="m7 10 5 5 5-5" />
    </svg>
  )
}

export function CloseGlyph(): React.JSX.Element {
  return (
    <svg viewBox="0 0 24 24" strokeWidth="2.25" aria-hidden="true">
      <path d="M6 6l12 12M18 6 6 18" />
    </svg>
  )
}

export function SubGlyph(): React.JSX.Element {
  return (
    <svg viewBox="0 0 10 10" strokeWidth="1.5" aria-hidden="true">
      <path d="M4 2l3 3-3 3" />
    </svg>
  )
}

export function CheckGlyph(): React.JSX.Element {
  return (
    <svg viewBox="0 0 12 12" strokeWidth="1.6" aria-hidden="true">
      <path d="M2.5 6.2l2.3 2.3 4.7-5" />
    </svg>
  )
}
