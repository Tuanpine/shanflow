// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { relTime, useStore, type CompactMeta } from '../../store'
import type { SessionUsage } from '../../store/usage-types'
import { payLong } from '../engines/pay-line'
import { fmtCount, type ContextReadout } from './context-readout'
import { FactDot } from '../lib/FactDot'

const BAR_TRACK = { '--at': '100%' } as React.CSSProperties

const compactionTitle = (c: CompactMeta): string =>
  [
    c.preTokens != null && c.postTokens != null ? `${fmtCount(c.preTokens)} → ${fmtCount(c.postTokens)}` : null,
    c.initiator
  ]
    .filter(Boolean)
    .join(' · ')

export function CodexContextPanel({
  sessionId,
  usage,
  readout
}: {
  sessionId: string
  usage: SessionUsage
  readout: ContextReadout
}): React.JSX.Element {
  const lastCompaction = useStore((s) => s.lastCompaction[sessionId])
  const pay = useStore((s) => payLong(s.engineAuth.codex))
  const { window, pct, known } = readout
  const tokens = fmtCount(usage.contextTokens)

  return (
    <>
      {known ? (
        <div className="ctxp-line">
          <span className="ctxp-pct num">{pct}%</span>
          <span className="ctxp-bar fixed" style={BAR_TRACK} aria-hidden="true">
            <i style={{ width: `${pct}%` }} />
          </span>
          <span className="ctxp-win num">{fmtCount(window)}</span>
        </div>
      ) : (
        <div className="ctxp-line">
          <span className="ctxp-pct num">
            {tokens} in context
            <FactDot />
            window not reported yet
          </span>
        </div>
      )}
      <div className="ctxp-body">
        <div className="ctxp-row">
          <span className="k">Codex compacts automatically near the limit</span>
        </div>
        {lastCompaction && (
          <div className="ctxp-row" data-tip={compactionTitle(lastCompaction)}>
            <span className="k">Last compaction</span>
            <span className="v">
              {relTime(lastCompaction.at) === 'now' ? 'just now' : `${relTime(lastCompaction.at)} ago`}
            </span>
          </div>
        )}
      </div>
      {usage.tokens > 0 && (
        <div className="ctxp-foot">
          <div className="ctxp-row">
            <span className="k">Session total</span>
            <span className="v num" data-tip="Input + output">
              {fmtCount(usage.tokens)} tokens
              {pay && (
                <>
                  <FactDot />
                  {pay}
                </>
              )}
            </span>
          </div>
        </div>
      )}
    </>
  )
}
