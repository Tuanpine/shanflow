// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { SVGProps } from 'react'

const QUOTE_PATH =
  '<path fill="currentColor" stroke="none" d="M2.5 12.5V8.6C2.5 5.6 4 3.8 6.9 3.2v1.9C5.4 5.6 4.7 6.6 4.6 8H7v4.5H2.5zm6.5 0V8.6C9 5.6 10.5 3.8 13.4 3.2v1.9c-1.5.5-2.2 1.5-2.3 2.9h2.4v4.5H9z"/>'

export const QUOTE_SVG = `<svg width="1em" height="1em" viewBox="0 0 16 16" aria-hidden="true">${QUOTE_PATH}</svg>`

export const QuoteMark = (p: SVGProps<SVGSVGElement>) => (
  <svg width="1em" height="1em" viewBox="0 0 16 16" aria-hidden="true" {...p} dangerouslySetInnerHTML={{ __html: QUOTE_PATH }} />
)
