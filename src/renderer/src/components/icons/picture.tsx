// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { SVGProps } from 'react'

export const PICTURE_SHAPES =
  '<rect x="2" y="2.5" width="12" height="11" rx="1.5"/><path d="M2 11l3.5-3.5 3 3 2-2L14 12"/><circle cx="10.5" cy="6" r="1.1"/>'

export const PICTURE_SVG = `<svg width="1em" height="1em" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true">${PICTURE_SHAPES}</svg>`

export const Image = (p: SVGProps<SVGSVGElement>) => (
  <svg
    width="1em"
    height="1em"
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.4}
    aria-hidden="true"
    {...p}
    dangerouslySetInnerHTML={{ __html: PICTURE_SHAPES }}
  />
)

const H = ({ sw = 1.8, ...p }: SVGProps<SVGSVGElement> & { sw?: number }) => (
  <svg
    width="1em"
    height="1em"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={sw}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    {...p}
  />
)
export const CopyImage = (p: SVGProps<SVGSVGElement>) => (
  <H {...p}>
    <rect x="7.5" y="7.5" width="12" height="12" rx="2.25" />
    <path d="M4.5 16.5V6A1.5 1.5 0 0 1 6 4.5h10.5" />
  </H>
)
export const CopiedImage = (p: SVGProps<SVGSVGElement>) => (
  <H sw={2} {...p}>
    <path d="m5.25 12.75 4.5 4.5 9-10.5" />
  </H>
)
export const ZoomActual = (p: SVGProps<SVGSVGElement>) => (
  <H {...p}>
    <circle cx="10.5" cy="10.5" r="6.45" />
    <path d="M15.3 15.3 21 21M7.5 10.5h6M10.5 7.5v6" />
  </H>
)
export const ZoomFit = (p: SVGProps<SVGSVGElement>) => (
  <H {...p}>
    <circle cx="10.5" cy="10.5" r="6.45" />
    <path d="M15.3 15.3 21 21M7.5 10.5h6" />
  </H>
)
export const Download = (p: SVGProps<SVGSVGElement>) => (
  <H {...p}>
    <path d="M12 4.5v10.5M7.5 10.5 12 15l4.5-4.5M5.25 19.5h13.5" />
  </H>
)
