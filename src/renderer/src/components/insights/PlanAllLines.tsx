// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { ENGINE_NAME } from '@shared/codex'
import type { AgentEngine } from '@shared/protocol'
import { ENGINE_MARK } from '../icons'
import { byPressure, fmtLimitReset, severity, type EnginePlan } from './plan-engines'

export function PlanAllLines({
  plans,
  onPick
}: {
  plans: readonly EnginePlan[]
  onPick: (engine: AgentEngine) => void
}): React.JSX.Element {
  return (
    <div className="pu-all">
      {byPressure(plans).map(({ plan, limit }) => {
        const Mark = ENGINE_MARK[plan.engine]
        const name = ENGINE_NAME[plan.engine]
        const pct = Math.round(limit.used)
        return (
          <button
            key={plan.engine}
            className={`pu-eng ${severity(limit.used)}`}
            data-tip={`${name} plan usage`}
            onClick={() => onPick(plan.engine)}
          >
            <Mark className="eng-ic" aria-hidden="true" />
            <span className="nm">{name}</span>
            <span className="w">{limit.name}</span>
            <span className="hbar">
              <i style={{ width: `${Math.min(100, pct)}%` }} />
            </span>
            <span className="pct">{pct}%</span>
            <span className="rs">{limit.resetsAt && `Resets ${fmtLimitReset(limit.resetsAt, limit.windowMins)}`}</span>
            <span className="go" aria-hidden="true">
              ›
            </span>
          </button>
        )
      })}
    </div>
  )
}
