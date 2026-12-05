// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useRef } from 'react'
import { onEscape } from './escape'
import { useConfirmKeys } from './useConfirmKeys'

export function InlineConfirm({
  className,
  label,
  onCancel,
  children
}: {
  className: string
  label: string
  onCancel: () => void
  children: React.ReactNode
}): React.JSX.Element {
  const ref = useRef<HTMLDivElement>(null)
  useConfirmKeys(ref, 'inline')
  return (
    <div ref={ref} className={className} role="group" aria-label={label} onKeyDown={onEscape(onCancel)}>
      {children}
    </div>
  )
}
