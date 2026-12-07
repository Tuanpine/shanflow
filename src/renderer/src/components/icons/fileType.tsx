// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ReactNode } from 'react'
import { fileKind, type FileGlyph } from '../lib/fileKind'
import { PICTURE_SHAPES } from './picture'

const DOC = <path d="M4 2h5l3 3v9H4z M9 2v3h3" />

const GLYPHS: Record<Exclude<FileGlyph, 'letters'>, ReactNode> = {
  file: DOC,
  text: (
    <>
      {DOC}
      <path d="M6 8.5h4M6 11h4" />
    </>
  ),
  react: (
    <>
      <ellipse cx="8" cy="8" rx="6.3" ry="2.4" />
      <ellipse cx="8" cy="8" rx="6.3" ry="2.4" transform="rotate(60 8 8)" />
      <ellipse cx="8" cy="8" rx="6.3" ry="2.4" transform="rotate(120 8 8)" />
      <circle cx="8" cy="8" r="0.9" fill="currentColor" stroke="none" />
    </>
  ),
  braces: (
    <path d="M6 2.5c-1.4 0-2 .6-2 1.9v1.8c0 .9-.5 1.6-1.4 1.8.9.2 1.4.9 1.4 1.8v1.8c0 1.3.6 1.9 2 1.9M10 2.5c1.4 0 2 .6 2 1.9v1.8c0 .9.5 1.6 1.4 1.8-.9.2-1.4.9-1.4 1.8v1.8c0 1.3-.6 1.9-2 1.9" />
  ),
  hash: <path d="M6.6 2.5 5.4 13.5M10.6 2.5 9.4 13.5M3 6h10.5M2.5 10H13" />,
  angle: <path d="M5.5 4 2 8l3.5 4M10.5 4 14 8l-3.5 4" />,
  markdown: (
    <>
      <rect x="1.5" y="3.5" width="13" height="9" rx="1.5" />
      <path d="M4 10.5v-5l2 2.2 2-2.2v5M11.5 5.5v5M9.8 8.8l1.7 1.7 1.7-1.7" />
    </>
  ),
  image: <g dangerouslySetInnerHTML={{ __html: PICTURE_SHAPES }} />,
  shell: <path d="m3 4.5 3.5 3.5L3 11.5M8.5 11.5H13" />,
  config: (
    <>
      <path d="M2.5 5H4M8 5h5.5M2.5 11h6M12 11h1.5" />
      <circle cx="6" cy="5" r="1.7" />
      <circle cx="10" cy="11" r="1.7" />
    </>
  ),
  lock: (
    <>
      <rect x="3.5" y="7" width="9" height="6.5" rx="1.2" />
      <path d="M5.5 7V5.2a2.5 2.5 0 0 1 5 0V7" />
    </>
  )
}

export const DirIcon = (): React.JSX.Element => (
  <svg className="dir-ico" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.2">
    <path d="M2 4.2h3.2l1.1 1.3H12v6.3H2z" />
  </svg>
)

export const WebIcon = (): React.JSX.Element => (
  <svg className="web-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden="true">
    <circle cx="8" cy="8" r="6.2" />
    <path d="M1.8 8h12.4" />
    <path d="M8 1.8c1.8 1.7 2.7 3.8 2.7 6.2S9.8 12.5 8 14.2C6.2 12.5 5.3 10.4 5.3 8S6.2 3.5 8 1.8z" />
  </svg>
)

const LETTER_SIZE = [0, 11, 9.6, 9]

export function FileTypeIcon({ name }: { name: string }) {
  const k = fileKind(name)
  return (
    <svg
      className={`file-ico ft ft-${k.tone}`}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.3}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      data-kind={k.letters ?? k.glyph}
    >
      {k.glyph === 'letters' ? <Letters text={k.letters!} /> : GLYPHS[k.glyph]}
    </svg>
  )
}

function Letters({ text }: { text: string }) {
  const wide = text.length > 2
  const size = LETTER_SIZE[text.length] ?? 9
  return (
    <text
      x="8"
      y={8 + size * 0.36}
      textAnchor="middle"
      fontSize={size}
      {...(wide && { textLength: 15, lengthAdjust: 'spacingAndGlyphs' })}
    >
      {text}
    </text>
  )
}
