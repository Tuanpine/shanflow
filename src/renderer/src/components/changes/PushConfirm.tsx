// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useRef } from 'react'
import type { UnpushedCommit } from '@shared/protocol'
import { useConfirmKeys } from '../lib/overlay/useConfirmKeys'
import { keyText } from '../lib/chords'
import { ESC } from '../lib/keyHint'
import { relAgo } from '../lib/rel-time'

export function PushConfirm({
  className,
  branch,
  commits,
  busy,
  disabled,
  pushTitle,
  onPush,
  onCancel
}: {
  className: string
  branch: string
  commits: UnpushedCommit[]
  busy: boolean
  disabled: boolean
  pushTitle?: string | undefined
  onPush: () => void
  onCancel: () => void
}): React.JSX.Element {
  const ref = useRef<HTMLDivElement>(null)
  useConfirmKeys(ref, 'inline')
  const n = commits.length
  return (
    <div className={`${className} confirm`} ref={ref} role="dialog" aria-label="Confirm push">
      <div className="pc-title">
        Push {n} commit{n === 1 ? '' : 's'}?
      </div>
      <div className="pc-ref">
        <span className="pc-local">{branch}</span> →{' '}
        <span className="pc-remote" data-tip={`origin/${branch}`}>
          origin
        </span>
      </div>
      <div className="pc-list">
        {commits.map((c) => (
          <div className="pc-commit" key={c.hash}>
            <span className="pc-sha">{c.hash}</span>
            <span className="pc-sub">{c.subject}</span>
            <span className="pc-age">{relAgo(c.at)}</span>
          </div>
        ))}
      </div>
      <div className="pc-actions">
        <button
          type="button"
          className="btn primary"
          autoFocus
          disabled={disabled}
          aria-disabled={disabled}
          data-tip={pushTitle}
          onClick={onPush}
        >
          {busy ? 'Pushing…' : 'Push'}
        </button>
        <button type="button" className="btn" onClick={onCancel}>
          Cancel <span className="key">{keyText(ESC)}</span>
        </button>
      </div>
    </div>
  )
}
