// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useRef } from 'react'
import type { AsideMessageRef } from '@shared/protocol'
import { useStore } from '../../store'
import type { Aside } from '../../store/types'
import { activateProps } from '../lib/activate'
import { dayLabel, timeLabel } from '../browser/menu/when'
import { ForkGlyph, MsgGlyph } from './asideGlyphs'
import { AsideExchange } from './AsideExchange'
import { oneLine } from './asideFormat'
import { useAsideFollow } from './useAsideFollow'

const START_TIP = 'Fresh copy of the session'

function MessageChip({ sessionId, message }: { sessionId: string; message: AsideMessageRef }) {
  const show = useStore((s) => s.showAsideMessage)
  const act = message.id ? { ...activateProps(() => show(sessionId, message), 'button'), 'data-tip': 'Show in thread' } : {}
  return (
    <span className={message.id ? 'iref' : 'iref plain'} {...act}>
      <span className="g">
        <MsgGlyph />
      </span>
      <span className="nm">{oneLine(message.opening)}</span>
    </span>
  )
}

function Scope({ sessionId, aside }: { sessionId: string; aside: Aside }) {
  const { scope } = aside
  if (scope.kind === 'explain')
    return (
      <>
        <span className="al">Break down</span>
        <MessageChip sessionId={sessionId} message={scope.message} />
      </>
    )
  if (scope.kind === 'message') return <MessageChip sessionId={sessionId} message={scope.message} />
  return <span className="al">{scope.kind === 'before-first-turn' ? 'Before the first turn' : 'Whole session'}</span>
}

function startedWhen(at: number): string {
  const day = dayLabel(at, Date.now())
  return day === 'Today' ? timeLabel(at) : `${day} ${timeLabel(at)}`
}

export function AsideStart({ sessionId, aside }: { sessionId: string; aside: Aside | undefined }) {
  return (
    <div className="a-head" data-tip={START_TIP}>
      <ForkGlyph />
      {aside ? <Scope sessionId={sessionId} aside={aside} /> : <span className="al">New side chat</span>}
      <span className="rule" />
      {aside && <span className="when">{startedWhen(aside.startedAt)}</span>}
    </div>
  )
}

export function AsideConversation({ sessionId, aside }: { sessionId: string; aside: Aside | undefined }) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const onScroll = useAsideFollow(scrollRef, aside?.id, aside?.lastAskedAt)
  const exchanges = aside?.exchanges ?? []
  return (
    <div
      className="aside-scroll"
      ref={scrollRef}
      onScroll={onScroll}
      data-va-read
      data-va-surface="aside"
      data-va-verbs="copy quote"
    >
      <AsideStart sessionId={sessionId} aside={aside} />
      {aside &&
        exchanges.map((_, i) => <AsideExchange key={i} sessionId={sessionId} aside={aside} index={i} />)}
    </div>
  )
}
