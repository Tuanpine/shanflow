// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export function OkTick({ className = 'act-ok' }: { className?: string | undefined }) {
  return (
    <svg className={className} viewBox="0 0 12 12" fill="none" stroke="currentColor" aria-hidden="true">
      <path d="M2 6.5L4.8 9 10 3.5" />
    </svg>
  )
}

export function XMark() {
  return (
    <svg className="act-xmark" viewBox="0 0 12 12" fill="none" stroke="currentColor" aria-hidden="true">
      <path d="M3 3l6 6M9 3l-6 6" />
    </svg>
  )
}

export function LayersMark() {
  return (
    <svg
      className="act-tool"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.4}
      aria-hidden="true"
    >
      <path d="M8 1.8l5.5 3L8 7.8 2.5 4.8 8 1.8z" />
      <path d="M2.6 8L8 11l5.4-3M2.6 11.2L8 14.2l5.4-3" />
    </svg>
  )
}
