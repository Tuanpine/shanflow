// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ThreadItem } from '../../../store'
import { absoluteTime } from '../../../store/helpers'
import { BreakDown } from '../../icons'
import { IconCopyButton } from '../prose/CopyButton'
import { assistantText } from '../blocks'
import { TurnStat } from './TurnStat'
import { TurnGloss } from './TurnGloss'
import { RelShort } from './RelShort'
import { ForkButton } from './ForkChooser'
import { trace } from '../../lib/trace'

const log = trace('thread')

export function TurnFoot({
  items,
  turnAt,
  anchorId,
  forkBefore,
  hold,
  onExplainSimply
}: {
  items: ThreadItem[]
  turnAt?: number | undefined
  anchorId: string
  forkBefore?: string | null | undefined
  hold?: boolean | undefined
  onExplainSimply?: (() => void) | undefined
}) {
  const tailActs = (
    <div className="tail-acts">
      <IconCopyButton
        className="tail-act"
        label="Copy answer"
        tip="Copy answer"
        getText={() => assistantText(items)}
      />
      {forkBefore !== undefined && <ForkButton before={forkBefore} anchorId={anchorId} />}
      {onExplainSimply && (
        <button
          className="tail-act"
          aria-label="Break down answer"
          data-tip="Break down answer"
          onClick={() => {
            log('explain-simply', { anchorId })
            onExplainSimply()
          }}
        >
          <BreakDown />
        </button>
      )}
    </div>
  )

  return (
    <div className={`turn-foot${hold ? ' drain-hold' : ''}`}>
      <div className="tail-verbs">
        {tailActs}
        <TurnGloss items={items} />
      </div>
      <div className="tail-meta">
        {!!turnAt && (
          <span className="tail-time num" data-tip={absoluteTime(turnAt)}>
            <RelShort at={turnAt} /> ago
          </span>
        )}
        <TurnStat anchorId={anchorId} />
      </div>
    </div>
  )
}
