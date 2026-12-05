// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { SVGProps } from 'react'

type P = SVGProps<SVGSVGElement>

const S = ({ sw, children, ...rest }: P & { sw: number; children: React.ReactNode }) => (
  <svg width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24" {...rest}>
    {children}
  </svg>
)

export const Viewfinder = (p: P) => (
  <S sw={2.2} {...p}>
    <path d="M3.75 8.25v-3a1.5 1.5 0 0 1 1.5-1.5h3M15.75 3.75h3a1.5 1.5 0 0 1 1.5 1.5v3M20.25 15.75v3a1.5 1.5 0 0 1-1.5 1.5h-3M8.25 20.25h-3a1.5 1.5 0 0 1-1.5-1.5v-3" />
    <circle cx="12" cy="12" r="2.4" fill="currentColor" stroke="none" />
  </S>
)
