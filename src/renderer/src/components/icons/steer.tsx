// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ReactNode } from 'react'

function Line14({ children }: { children: ReactNode }) {
  return (
    <svg
      width="1em"
      height="1em"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.4}
      strokeLinecap="round"
      strokeLinejoin="round"
      viewBox="0 0 14 14"
    >
      {children}
    </svg>
  )
}

export function SendNow() {
  return (
    <Line14>
      <path d="M7 11V3.5M4 6.5 7 3.5 10 6.5" />
    </Line14>
  )
}

export function TakeBack() {
  return (
    <Line14>
      <path d="M5.5 2.5 2.5 5.5 5.5 8.5" />
      <path d="M2.5 5.5H9a2.75 2.75 0 0 1 0 5.5H7" />
    </Line14>
  )
}
