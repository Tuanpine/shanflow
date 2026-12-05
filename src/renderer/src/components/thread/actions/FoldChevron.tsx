// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { ChevronRight } from '../../icons'

export function FoldChevron({
  open,
  label,
  chevClass,
  className,
  onToggle
}: {
  open: boolean
  label: string
  chevClass: string
  className?: string | undefined
  onToggle: () => void
}) {
  return (
    <button
      className={`fold-chev${className ? ` ${className}` : ''}`}
      aria-expanded={open}
      aria-label={label}
      data-tip={label}
      onClick={(e) => {
        e.stopPropagation()
        onToggle()
      }}
    >
      <ChevronRight className={chevClass} aria-hidden="true" />
    </button>
  )
}
