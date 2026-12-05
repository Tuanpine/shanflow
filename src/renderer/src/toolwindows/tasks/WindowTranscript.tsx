// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ActionCard } from '@shared/protocol'
import type { ThreadItem } from '../../store/types'
import { ToolMark } from '../../components/icons'
import { target, verbsForCard } from '../../components/lib/actionVerb'
import { MarkdownText } from '../../components/thread/MarkdownText'

function Step({ card }: { card: ActionCard }) {
  const verbs = verbsForCard(card)
  return (
    <div className="act">
      <div className="act-h">
        <ToolMark kind={card.kind} tool={card.tool} />
        <span className="act-verb">{card.status === 'running' ? verbs.doing : verbs.done}</span>
        <span className="act-target">{target(card)}</span>
        {card.resultLabel && (
          <span className="act-status">
            <span className="act-stat">{card.resultLabel}</span>
          </span>
        )}
      </div>
    </div>
  )
}

export function WindowTranscript({ items }: { items: ThreadItem[] }) {
  return (
    <>
      {items.map((it) =>
        it.role === 'assistant' ? (
          <MarkdownText key={it.id} text={it.text} />
        ) : it.role === 'action' ? (
          <Step key={it.id} card={it.card} />
        ) : null
      )}
    </>
  )
}
