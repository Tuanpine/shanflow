// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useState } from 'react'
import type { AgentEngine } from '@shared/protocol'
import { ENGINE_NAME } from '@shared/codex'
import { ChevronUp, Clock, Close, ENGINE_MARK } from '../icons'
import { trace } from '../lib/trace'
import { tightest, type LimitRow } from './limit-rows'
import { useUsageEngines, type UsageEngine } from './usage-engines'
import { EngineLine, LimitLine, LimitMeter } from './usage-meters'

const log = trace('app')

type View = 'line' | 'full' | 'hidden'
const VIEW_KEY = 'planUsageView'
const loadView = (): View => {
  const v = localStorage.getItem(VIEW_KEY)
  return v === 'full' || v === 'hidden' ? v : 'line'
}

interface Swap {
  from: AgentEngine
  to: AgentEngine
}

let opener: ((to: AgentEngine) => boolean) | null = null
export const openPlanBox = (to: AgentEngine): boolean => opener?.(to) ?? false

const hotNames = (engines: UsageEngine[], multi: boolean, except?: LimitRow): string[] =>
  engines.flatMap((e) =>
    e.rows
      .filter((r) => r.hot && r !== except)
      .map((r) => `${multi ? `${ENGINE_NAME[e.engine]} · ` : ''}${r.label} at ${r.pct}%`)
  )

export function EngineUsageBox(): React.JSX.Element | null {
  const [view, setView] = useState<View>(loadView)
  const [swap, setSwap] = useState<Swap | null>(null)
  const { engines, selected, multi } = useUsageEngines(view === 'full')
  const show = (next: View): void => {
    log('plan-usage', { view: next })
    localStorage.setItem(VIEW_KEY, next)
    setView(next)
    setSwap(null)
  }
  useEffect(() => {
    opener = (to) => {
      if (!engines.some((e) => e.engine === to)) return false
      show('full')
      if (to !== selected) setSwap({ from: selected, to })
      return true
    }
    return () => {
      opener = null
    }
  })
  const swapped = view === 'full' && swap?.from === selected ? engines.find((e) => e.engine === swap.to) : undefined
  const shown = swapped ?? engines.find((e) => e.engine === selected)
  if (!shown) return null
  const caption = multi ? `${ENGINE_NAME[shown.engine]} usage` : 'Plan usage'

  if (view === 'hidden') {
    return <UsagePull caption={caption} why={shown.note ?? hotNames(engines, multi)[0]} onShow={() => show('line')} />
  }

  const line = shown.rows[0]!
  const onAreaClick = (e: React.MouseEvent): void => {
    const t = e.target as Element
    if (t.closest('.limits-x') || !t.closest('.limits-head, .limits-line')) return
    show(view === 'full' ? 'line' : 'full')
  }
  return (
    <section className="limits" data-state={view} aria-label={caption} onClick={onAreaClick}>
      <UsageHead
        engine={multi ? shown.engine : undefined}
        caption={caption}
        full={view === 'full'}
        folded={view === 'line' ? hotNames(engines, multi, line)[0] : undefined}
        onHide={() => show('hidden')}
      />
      {view === 'full' ? (
        <UsageFull
          shown={shown}
          others={multi ? engines.filter((e) => e !== shown) : []}
          onOpen={(to) => setSwap({ from: selected, to })}
        />
      ) : (
        <LimitLine row={line} note={shown.note} engine={shown.engine} named={multi} />
      )}
    </section>
  )
}

interface HeadProps {
  engine: AgentEngine | undefined
  caption: string
  full: boolean
  folded: string | undefined
  onHide: () => void
}

function UsageHead({ engine, caption, full, folded, onHide }: HeadProps): React.JSX.Element {
  const Mark = engine && ENGINE_MARK[engine]
  const expTitle = full ? 'Show less' : folded ? `Show all limits — ${folded}` : 'Show all limits'
  return (
    <div className="limits-head">
      {Mark && <Mark className="em" aria-hidden="true" />}
      <span className="limits-cap">{caption}</span>
      <button
        className={`limits-btn limits-exp${folded ? ' warn' : ''}`}
        aria-expanded={full}
        aria-controls="limitsMore"
        data-tip={expTitle}
        aria-label={expTitle}
      >
        <ChevronUp />
      </button>
      <button className="limits-btn limits-x" data-tip="Hide plan usage" aria-label="Hide plan usage" onClick={onHide}>
        <Close aria-hidden="true" />
      </button>
    </div>
  )
}

interface PullProps {
  caption: string
  why: string | undefined
  onShow: () => void
}

function UsagePull({ caption, why, onShow }: PullProps): React.JSX.Element {
  const title = why ? `Show plan usage — ${why}` : 'Show plan usage'
  return (
    <section className="limits" data-state="hidden" aria-label={caption}>
      <button className={`limits-pull${why ? ' warn' : ''}`} data-tip={title} aria-label={title} onClick={onShow}>
        <Clock />
        <ChevronUp />
      </button>
    </section>
  )
}

interface FullProps {
  shown: UsageEngine
  others: UsageEngine[]
  onOpen: (engine: AgentEngine) => void
}

function UsageFull({ shown, others, onOpen }: FullProps): React.JSX.Element {
  return (
    <div className="limits-more" id="limitsMore">
      <div className="limits-more eng-wins">
        {shown.note && <LimitLine row={shown.rows[0]!} note={shown.note} named={false} />}
        {shown.rows.map((r) => (
          <LimitMeter key={r.label} row={r} />
        ))}
      </div>
      {others.length > 0 && (
        <div className="eng-list">
          {others.map((e, slot) => (
            <EngineLine
              key={slot}
              engine={e.engine}
              row={tightest(e.rows)}
              hot={e.rows.some((r) => r.hot)}
              onOpen={() => onOpen(e.engine)}
            />
          ))}
        </div>
      )}
    </div>
  )
}
