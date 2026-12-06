// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { UsageEngine, UsageGuardrails } from '@shared/protocol'
import { isExternalEngine } from '@shared/engines'
import { formatTokens } from '../../store'
import { RowMark } from './EngineSeg'

const METHOD =
  'Counts the auto-compactions in this window. Tokens: the context before each one, less the next request’s prompt. Compactions you ran, and those while idle, aren’t counted.'

export function GuardrailsCard({
  guardrails,
  engine,
  marks
}: {
  guardrails: UsageGuardrails | null
  engine: UsageEngine
  marks: boolean
}): React.JSX.Element | null {
  if (!guardrails || (engine !== 'all' && isExternalEngine(engine)) || guardrails.autoCompactions === 0) return null
  return (
    <>
      <div className="section-lbl">
        <span className="lbl">Guardrails, measured</span>
        {marks && <RowMark engine="claude" />}
      </div>
      <div className="proof">
        <div className="proof-cols">
          <span>Event class</span>
          <span className="pc-n">Counted</span>
          <span className="pc-t">Tokens</span>
        </div>
        <div className="proof-row" data-tip="Context re-reads avoided">
          <span className="pr-what">
            <b>Auto-compaction</b>
          </span>
          <span className="pr-n">
            <b>{guardrails.autoCompactions}</b>
          </span>
          <span className="pr-v">
            <strong>{formatTokens(guardrails.tokensAvoided)}</strong>
          </span>
        </div>
      </div>
      <div className="proof-foot">
        <button className="pr-method" data-tip={METHOD}>
          Method &amp; event record
          <svg viewBox="0 0 12 12" aria-hidden="true">
            <path d="M2 6h7M6.5 2.5 10 6 6.5 9.5" />
          </svg>
        </button>
      </div>
    </>
  )
}
