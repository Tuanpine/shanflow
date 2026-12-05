// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { formatTokens, cacheHitPct } from '../../store'
import type { UsageCost, UsageStats } from '@shared/protocol'
import { fmtUsd, unpricedNote } from './cost'
import { FactDot } from '../lib/FactDot'

const WARM_TEACHING = 'A warm read costs about 10× less than a cold one.'
const COLD_CAUSE = 'reopened after idling past the cache’s lifetime'

export function coldReadRecord(coldWrites: UsageStats['coldWrites']): string {
  if (coldWrites.count === 0) return 'No cold re-reads this window.'
  const size = formatTokens(coldWrites.tokens)
  return coldWrites.count === 1
    ? `One cold re-read this window, ~${size}: a session ${COLD_CAUSE}.`
    : `${coldWrites.count} cold re-reads this window, ~${size}: sessions ${COLD_CAUSE}.`
}

function warmTip(stats: UsageStats): string {
  return stats.caps.coldWrites ? `${WARM_TEACHING} ${coldReadRecord(stats.coldWrites)}` : WARM_TEACHING
}

function CostTile({ cost }: { cost: UsageCost }): React.JSX.Element {
  const note = unpricedNote(cost.unpriced)
  return (
    <div className="stat" data-tip={note ?? 'Not a bill'}>
      <span className="lbl">Cost</span>
      <span className="num">{fmtUsd(cost.usd)}</span>
      <span className="sub">
        at list price
        {note && (
          <>
            <FactDot />
            partial
          </>
        )}
      </span>
    </div>
  )
}

export function WinStrip({ stats }: { stats: UsageStats }): React.JSX.Element {
  const { caps } = stats
  return (
    <div className="win-strip">
      <div className="stat" data-tip={caps.cacheReads ? 'Input, output and cache reads' : 'Input and output'}>
        <span className="lbl">Tokens</span>
        <span className="num">{formatTokens(stats.totalTokens)}</span>
      </div>
      <CostTile cost={stats.cost} />
      <div className="stat">
        <span className="lbl">Sessions</span>
        <span className="num">{stats.sessionCount}</span>
        <span className="sub">{stats.turns} turns</span>
      </div>
      {caps.cacheReads && (
        <div className="stat">
          <span className="lbl">Warm reads</span>
          <span className="num">{cacheHitPct(stats.cacheReadInputTokens, stats.totalInputTokens)}</span>
          <span className="info-i" data-tip={warmTip(stats)}>
            i
          </span>
        </div>
      )}
    </div>
  )
}
