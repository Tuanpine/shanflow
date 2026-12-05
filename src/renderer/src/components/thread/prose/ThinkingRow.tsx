// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useStore, type ThreadItem } from '../../../store'
import { FoldChevron } from '../actions/FoldChevron'
import { fmtDuration, fmtTokens } from '../../lib/format'
import { Facts } from '../../lib/FactDot'
import { ThinkingEye, useThinkingPosture } from './ThinkingEye'
import { useRibbonMotion, ribbonClass } from './thinking-motion'
import { useDeparture } from '../hooks/useThinkingDeparture'

type ThinkingItem = Extract<ThreadItem, { role: 'thinking' }>

function ribbonLabel(item: ThinkingItem): { verb: string; dur?: string; meta?: string } {
  const parts: string[] = []
  if (item.tokens) parts.push(`${fmtTokens(item.tokens)} tokens`)
  if (!item.streaming) {
    if (item.durationMs)
      return { verb: 'Thought for', dur: fmtDuration(Math.max(1, Math.round(item.durationMs / 1000))) }
    return parts.length ? { verb: 'Thought', meta: parts.join(' · ') } : { verb: 'Thought' }
  }
  return { verb: 'Thinking', ...(parts.length ? { meta: parts.join(' · ') } : {}) }
}

function ThinkingSentence({
  label,
  alive
}: {
  label: ReturnType<typeof ribbonLabel>
  alive: boolean
}) {
  return (
    <span className={`think-sent${alive ? ' crest' : ''}`}>
      <span className="act-verb think-verb">
        {label.verb}
        {label.dur && <span className="th-dur">{label.dur}</span>}
      </span>
      {label.meta && (
        <span className="think-meta">
          <Facts text={label.meta} />
        </span>
      )}
    </span>
  )
}

export function ThinkingRow({ item, live }: { item: ThinkingItem; live?: boolean | undefined }) {
  const posture = useThinkingPosture()
  const claim = useStore((s) => s.thinkingClaims[item.id])
  const setThinkingClaim = useStore((s) => s.setThinkingClaim)
  const hidden = posture === 'hidden'
  const departure = useDeparture(item.id)
  const m = useRibbonMotion({ item, hidden, claim, live, departure })

  const expandable = item.text.length > 0
  const open = expandable && (m.departing && m.byHand ? true : (claim ?? posture === 'expanded'))
  const label = ribbonLabel(m.showLive ? { ...item, streaming: true } : item)
  return (
    <div ref={m.rowRef} className={ribbonClass(m, open, expandable)}>
      <div
        className={`act-h${expandable ? ' expandable' : ''}`}
        onClick={expandable ? () => setThinkingClaim(item.id, !open) : undefined}
      >
        <ThinkingSentence label={label} alive={m.alive} />
        <ThinkingEye />
        <span className="act-target">
          {!expandable && !item.streaming && (
            <span className="think-gone">Reasoning not kept after reload</span>
          )}
        </span>
        {expandable && (
          <FoldChevron
            open={open}
            label={open ? 'Hide reasoning' : 'Show reasoning'}
            chevClass="act-chev"
            className="think-chev"
            onToggle={() => setThinkingClaim(item.id, !open)}
          />
        )}
      </div>
      {open && (
        <div className="act-body">
          <div className="think-text">{item.text}</div>
        </div>
      )}
    </div>
  )
}
