// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { createContext, useContext, useEffect, useId, useRef, type HTMLAttributes, type ReactNode } from 'react'
import { settleAct } from './card-keys'

export type DcKind =
  'shield' | 'denied' | 'stop' | 'question' | 'plan' | 'plug' | 'send' | 'closed' | 'nest' | 'clock' | 'search' | 'globe' | 'lock'

const PATHS: Record<DcKind, ReactNode> = {
  shield: <path d="M8 1.5l5 2v4c0 3-2.2 5.5-5 7-2.8-1.5-5-4-5-7v-4l5-2z" />,
  denied: <path d="M8 1.5l5 2v4c0 3-2.2 5.5-5 7-2.8-1.5-5-4-5-7v-4l5-2zM5.5 5.5l5 5" />,
  stop: (
    <>
      <path d="M5.2 1.5h5.6l3.7 3.7v5.6l-3.7 3.7H5.2l-3.7-3.7V5.2l3.7-3.7z" />
      <path d="M8 5v3.6M8 11.2v.1" />
    </>
  ),
  question: (
    <>
      <path d="M5.8 6a2.2 2.2 0 114.4.6c-.5 1-1.7 1.2-2.2 2.2v.7M8 12.4v.1" />
      <circle cx="8" cy="8" r="6.5" />
    </>
  ),
  plan: (
    <>
      <rect x="2.5" y="2.5" width="11" height="11" rx="2.5" />
      <path d="M5.4 8.2l1.8 1.8 3.4-3.9" />
    </>
  ),
  plug: <path d="M6 1.8v3M10 1.8v3M4.6 4.8h6.8v2.6a3.4 3.4 0 01-6.8 0V4.8zM8 10.8v3.4" />,
  send: <path d="M2 8l12-5-3.5 11L7.5 10 2 8zM7.5 10L14 3" />,
  nest: <path d="M4 2.5v5.5a2 2 0 0 0 2 2h7.5M10.5 7l3 3-3 3" />,
  clock: (
    <>
      <circle cx="8" cy="8" r="6" />
      <path d="M8 4.8V8l2.1 1.3" />
    </>
  ),
  closed: (
    <>
      <circle cx="8" cy="8" r="6" />
      <path d="M8 5v3.5M8 11h.01" />
    </>
  ),
  search: (
    <>
      <circle cx="7" cy="7" r="4.3" />
      <path d="M10.3 10.3L14 14" />
    </>
  ),
  lock: (
    <>
      <rect x="3" y="7" width="10" height="7" rx="1.5" />
      <path d="M5.5 7V5a2.5 2.5 0 015 0v2" />
    </>
  ),
  globe: (
    <>
      <circle cx="8" cy="8" r="6.2" />
      <path d="M1.8 8h12.4M8 1.8c1.9 2 1.9 10.4 0 12.4M8 1.8c-1.9 2-1.9 10.4 0 12.4" />
    </>
  )
}

export function DcIcon({ kind }: { kind: DcKind }) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {PATHS[kind]}
    </svg>
  )
}

const TitleId = createContext<string | undefined>(undefined)

export function DcHead({ kind, children, after }: { kind: DcKind; children: ReactNode; after?: ReactNode }) {
  const id = useContext(TitleId)
  return (
    <div className="dc-head">
      <DcIcon kind={kind} />
      <span className="dc-title" id={id}>
        {children}
      </span>
      {after}
    </div>
  )
}

type CardProps = HTMLAttributes<HTMLDivElement> & { tone?: 'msg' | 'danger' | 'msg danger' | undefined }

export function DecisionCard({ tone, className, children, ...rest }: CardProps) {
  const cls = ['dc', tone, className].filter(Boolean).join(' ')
  const titleId = useId()
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => settleAct(root.current))
  return (
    <div ref={root} role="group" aria-labelledby={titleId} className={cls} {...rest}>
      <TitleId.Provider value={titleId}>{children}</TitleId.Provider>
    </div>
  )
}

export function DcRecord({
  kind,
  tone,
  oneLine,
  children
}: {
  kind: DcKind
  tone?: 'denied' | 'approved' | undefined
  oneLine?: boolean
  children: ReactNode
}) {
  return (
    <div className={`perm-note${tone ? ` ${tone}` : ''}${oneLine ? ' one-line' : ''}`} role="status">
      <DcIcon kind={kind} />
      <span className="pn-t">{children}</span>
    </div>
  )
}

const CODE = /`([^`\n]+)`/g

export function withInlineCode(text: string): ReactNode[] {
  return text.split(CODE).map((part, i) => (i % 2 ? <code key={i}>{part}</code> : part))
}

export const withoutCodeMarks = (text: string): string => text.replace(CODE, '$1')
