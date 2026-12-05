// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ReactNode } from 'react'

export function BgTaskHead({
  name,
  parentName,
  onBack,
  controls
}: {
  name: string
  parentName: string | undefined
  onBack?: (() => void) | undefined
  controls?: ReactNode
}) {
  const backTo = parentName ?? 'Background tasks'
  return (
    <div className="bt-head">
      {onBack && (
        <button className="back-btn" data-tip={`Back to ${backTo}`} aria-label={`Back to ${backTo}`} onClick={onBack}>
          <svg viewBox="0 0 12 12">
            <path d="M7.5 2L3.5 6l4 4" />
          </svg>
          <span className="bk-word">{parentName ?? 'tasks'}</span>
        </button>
      )}
      <b className="bt-name" data-tip={name}>
        {name}
      </b>
      {controls && <span className="bt-head-right">{controls}</span>}
    </div>
  )
}
