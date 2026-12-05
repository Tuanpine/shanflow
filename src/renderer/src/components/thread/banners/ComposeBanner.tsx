// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ReactNode } from 'react'
import { Warn } from '../../icons'

export type BannerTone = 'danger' | 'warn'

export interface BannerAction {
  label: string
  onClick: () => void
}

export function ComposeBanner({
  tone,
  word,
  message,
  action,
  onDismiss,
  icon
}: {
  tone: BannerTone
  word: string
  message: ReactNode
  action?: BannerAction
  onDismiss?: () => void
  icon?: ReactNode
}) {
  return (
    <div className={`compose-banner ${tone}`} role="alert">
      {icon ?? <Warn />}
      <span className="cb-text">
        <b>{word}</b> {message}
      </span>
      {action && (
        <button className="cb-btn" onClick={action.onClick}>
          {action.label}
        </button>
      )}
      {onDismiss && (
        <button className="cb-dismiss" onClick={onDismiss} data-tip="Dismiss" aria-label="Dismiss">
          ×
        </button>
      )}
    </div>
  )
}
