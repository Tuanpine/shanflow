// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ReactElement, ReactNode } from 'react'

const lucide = (paths: ReactNode, stroke = 1.5): ReactElement => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={stroke}
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    {paths}
  </svg>
)

export function MessagesGlyph() {
  return (
    <svg fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
      <path d="M21 11.5a8.4 8.4 0 0 1-11.9 7.6L3 21l1.9-6.1A8.4 8.4 0 1 1 21 11.5z" />
    </svg>
  )
}
export function DetailsGlyph() {
  return lucide(<path d="M3 6h.01M3 12h.01M3 18h.01M8 6h13M8 12h13M8 18h13" />)
}
export function GlobeGlyph() {
  return lucide(
    <>
      <circle cx="12" cy="12" r="10" />
      <path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20" />
      <path d="M2 12h20" />
    </>
  )
}
export function FilesGlyph() {
  return lucide(
    <path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z" />
  )
}
export function ChangesGlyph() {
  return lucide(
    <>
      <circle cx="12" cy="12" r="3" />
      <line x1="3" x2="9" y1="12" y2="12" />
      <line x1="15" x2="21" y1="12" y2="12" />
    </>
  )
}
export function TerminalToolGlyph() {
  return lucide(
    <>
      <path d="M12 19h8" />
      <path d="m4 17 6-6-6-6" />
    </>
  )
}
export function RailOptionsGlyph() {
  return lucide(
    <>
      <path d="M20 7h-9" />
      <path d="M14 17H5" />
      <circle cx="17" cy="17" r="3" />
      <circle cx="7" cy="7" r="3" />
    </>,
    2.25
  )
}
export function HalfLitGlyph() {
  return lucide(
    <>
      <circle cx="12" cy="12" r="9.15" />
      <path d="M12 2.85a9.15 9.15 0 0 1 0 18.3z" fill="currentColor" stroke="none" />
    </>,
    1.8
  )
}
export function HistoryGlyph() {
  return lucide(
    <>
      <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
      <path d="M3 3v5h5" />
      <path d="M12 7v5l4 2" />
    </>,
    1.8
  )
}
export function TerminalGlyph() {
  return (
    <svg fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
      <path d="M5 8l4 4-4 4M13 16h6" />
    </svg>
  )
}
export function KeyboardGlyph() {
  return (
    <svg fill="none" stroke="currentColor" strokeWidth={1.3} strokeLinecap="round" viewBox="0 0 16 16">
      <rect x="1.5" y="4" width="13" height="8.5" rx="1.5" />
      <path d="M4 6.8h.01M6.7 6.8h.01M9.4 6.8h.01M12.1 6.8h.01M5 10h6" />
    </svg>
  )
}
