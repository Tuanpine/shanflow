// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { ChangeType, FileChange } from '@shared/protocol'
import { docZoom, layoutRect, type LayoutRect } from '../../../fontScale'
import { gitClass, gitMarkOf } from '../../lib/gitStatus'
import type { HoverFuse } from '../../plan/peekHover'
import { Delta } from '../actions/StatusMarks'

const GAP = 8
const STATUS: Record<ChangeType, string> = {
  M: 'Modified',
  A: 'Added',
  N: 'New',
  D: 'Deleted',
  R: 'Renamed'
}

export function ChangePeek({
  files,
  at,
  fuse,
  onOpen,
  gloss
}: {
  files: FileChange[]
  gloss?: string | undefined
  at: LayoutRect
  fuse: HoverFuse
  onOpen: (path: string) => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [below, setBelow] = useState(false)
  useLayoutEffect(() => {
    const el = ref.current!
    const thread = el.ownerDocument.querySelector('.thread')
    setBelow(at.top - GAP - el.offsetHeight < (thread ? layoutRect(thread).top : 0))
  }, [at])
  const z = docZoom()
  const right = innerWidth / z - at.right
  const style = below ? { top: at.bottom + GAP, right } : { bottom: innerHeight / z - at.top + GAP, right }
  return createPortal(
    <div
      ref={ref}
      className="chg-peek"
      style={style}
      role="menu"
      aria-label="Files changed in this turn"
      onMouseEnter={fuse.enter}
      onMouseLeave={fuse.leave}
      onClick={(e) => e.stopPropagation()}
    >
      {gloss && <div className="cp-gloss">{gloss}</div>}
      <div className="cp-rows">
        {files.map((f) => (
          <button
            key={f.path}
            className={`cp-row ${f.changeType === 'D' ? 'del' : (gitClass(gitMarkOf(f)) ?? '')}`}
            role="menuitem"
            data-tip={STATUS[f.changeType]}
            onClick={() => onOpen(f.path)}
          >
            <span className="cp-name">{f.fileName}</span>
            {f.dir && (
              <span className="cp-dir">
                <bdi>{f.dir}</bdi>
              </span>
            )}
            <Delta additions={f.additions} deletions={f.deletions} className="cp-delta" />
          </button>
        ))}
      </div>
    </div>,
    document.body
  )
}
