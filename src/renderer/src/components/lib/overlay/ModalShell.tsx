// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useRef } from 'react'
import { useModalFocus } from './useModalFocus'

export function ModalShell({
  label,
  onScrimClick,
  overlayClass,
  modalClass,
  children
}: {
  label: string
  onScrimClick: () => void
  overlayClass?: string
  modalClass?: string
  children: React.ReactNode
}): React.JSX.Element {
  const ref = useRef<HTMLDivElement>(null)
  useModalFocus(ref)
  return (
    <div
      className={overlayClass ? `modal-overlay ${overlayClass}` : 'modal-overlay'}
      onClick={onScrimClick}
    >
      <div
        ref={ref}
        className={modalClass ? `modal ${modalClass}` : 'modal'}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  )
}
