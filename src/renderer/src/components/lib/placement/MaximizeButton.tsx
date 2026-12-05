// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
const MAXIMIZE = 'M9.5 2.5h4v4M13.5 2.5 9 7M6.5 13.5h-4v-4M2.5 13.5 7 9'
const RESTORE = 'M13.5 2.5 9 7M9 3.5V7h3.5M2.5 13.5 7 9M7 12.5V9H3.5'

export function MaximizeButton({ maximized, onToggle }: { maximized: boolean; onToggle: (() => void) | undefined }): React.JSX.Element {
  return (
    <button
      className="ico-btn maximize-btn"
      aria-pressed={maximized}
      data-tip={maximized ? 'Restore' : 'Maximize'}
      aria-label={maximized ? 'Restore the reader' : 'Maximize the reader'}
      onClick={onToggle}
    >
      <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round">
        <path d={maximized ? RESTORE : MAXIMIZE} />
      </svg>
    </button>
  )
}
