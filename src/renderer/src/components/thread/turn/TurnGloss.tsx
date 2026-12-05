// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useMemo, useRef, useState } from 'react'
import { useStore, type ThreadItem } from '../../../store'
import { holdsAnchor } from '../../../store/turn-settle'
import { layoutRect, type LayoutRect } from '../../../fontScale'
import { Spark } from '../../icons'
import { hoverFuse } from '../../plan/peekHover'
import { Delta } from '../actions/StatusMarks'
import { ChangePeek } from './ChangePeek'
import { turnFiles } from './turnFiles'
import { useThreadSession } from '../thread-engine'
import { plural } from '../../lib/plural'

const PEEK_OPEN_MS = 200

export function TurnGloss({ items }: { items: ThreadItem[] }) {
  const scopeChangesToTurn = useStore((s) => s.scopeChangesToTurn)
  const openTmPointForTurn = useStore((s) => s.openTmPointForTurn)
  const openReview = useStore((s) => s.openReview)
  const sessionId = useThreadSession()
  const chipRef = useRef<HTMLDivElement>(null)
  const [peekAt, setPeekAt] = useState<LayoutRect | null>(null)
  const fuse = useMemo(
    () => hoverFuse((open) => setPeekAt(open && chipRef.current ? layoutRect(chipRef.current) : null), PEEK_OPEN_MS),
    []
  )
  useEffect(() => fuse.cancel, [fuse])

  const diffs = items.flatMap((it) => (it.role === 'action' && it.diff ? [it.diff] : []))
  if (!diffs.length) return null

  const paths = [...new Set(diffs.map((d) => d.path))]
  const files = paths.length
  const additions = diffs.reduce((n, d) => n + d.additions, 0)
  const deletions = diffs.reduce((n, d) => n + d.deletions, 0)
  const count = plural(files, 'file')

  const anchor = items.find(holdsAnchor)
  const gloss = anchor?.gloss
  const uuid = anchor?.checkpointUuid
  const openTurnDiff = (): void => {
    if (uuid != null) openTmPointForTurn(uuid)
    else scopeChangesToTurn({ sessionId, paths, files, additions, deletions })
  }
  const openTurnFile = (path: string): void => {
    fuse.cancel()
    setPeekAt(null)
    if (uuid != null) return openTmPointForTurn(uuid, path)
    scopeChangesToTurn({ sessionId, paths, files, additions, deletions })
    void openReview({ file: path })
  }

  return (
    <>
      <div
        ref={chipRef}
        className={peekAt ? 'turn-gloss is-peeking' : 'turn-gloss'}
        role="button"
        tabIndex={0}
        onMouseEnter={fuse.enter}
        onMouseLeave={fuse.leave}
        onClick={openTurnDiff}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            openTurnDiff()
          }
        }}
      >
        <Spark />
        <span className="tg-text">
          {count}
          <Delta additions={additions} deletions={deletions} className="tg-delta" />
        </span>
      </div>
      {peekAt && <ChangePeek
          files={turnFiles(diffs)}
          at={peekAt}
          fuse={fuse}
          onOpen={openTurnFile}
          gloss={gloss?.state === 'ready' ? gloss.text : undefined}
        />}
    </>
  )
}
