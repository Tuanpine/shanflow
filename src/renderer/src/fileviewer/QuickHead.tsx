// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ReactNode } from 'react'
import { Close, PopOut } from '../components/icons'
import { ENTER, ESC, ownKeyTip } from '../components/lib/keyHint'

export function QuickHead({
  title,
  actions,
  onOpenWindow,
  onClose
}: {
  title: ReactNode
  actions?: ReactNode | undefined
  onOpenWindow: () => void
  onClose?: (() => void) | undefined
}): React.JSX.Element {
  return (
    <div className="qv-head">
      {title}
      <span className="qv-acts">
        {actions}
        <button className="qv-ico" data-tip="Open in window" {...ownKeyTip(ENTER)} aria-label="Open in a window" onClick={onOpenWindow}>
          <PopOut />
        </button>
        {onClose && (
          <button className="qv-ico" data-tip="Close" {...ownKeyTip(ESC)} aria-label="Close" onClick={onClose}>
            <Close />
          </button>
        )}
      </span>
    </div>
  )
}
