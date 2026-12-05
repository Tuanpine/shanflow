// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentEngine } from '@shared/protocol'
import { ENGINE_NAME } from '@shared/codex'
import { Clock, ENGINE_MARK } from '../icons'
import { resetsText, rowTitle, type LimitRow } from './limit-rows'
import { FactDot, Facts } from '../lib/FactDot'

export function LimitMeter({ row }: { row: LimitRow }): React.JSX.Element {
  return (
    <div className={`mtr${row.hot ? ' warn' : ''}`}>
      <div className="mtr-top">
        <span className="k">{row.label}</span>
        <span className="v num">
          <span className="pct">{row.pct}%</span>
          {row.reset !== undefined && (
            <>
              <FactDot />
              {resetsText(row.reset)}
            </>
          )}
        </span>
      </div>
      <span className="mtr-bar">
        <i style={{ width: `${row.pct}%` }} />
      </span>
    </div>
  )
}

interface LineProps {
  row: LimitRow
  note: string | undefined
  engine?: AgentEngine
  named: boolean
}

export function LimitLine({ row, note, engine, named }: LineProps): React.JSX.Element {
  const Mark = engine && ENGINE_MARK[engine]
  return (
    <div
      className={`limits-line${row.hot || note ? ' warn' : ''}`}
      role={note ? 'status' : undefined}
      data-tip={note ? undefined : `${engine && named ? `${ENGINE_NAME[engine]} · ` : ''}${rowTitle(row)}`}
    >
      {Mark ? <Mark className="em" aria-hidden="true" /> : <Clock className="limits-ic" />}
      <span className="limits-sum num">
        <span className="pct">{note ? <Facts text={note} /> : `${row.pct}%`}</span>
      </span>
      {!note && (
        <span className="mtr-bar">
          <i style={{ width: `${row.pct}%` }} />
        </span>
      )}
      {!note && row.reset !== undefined && <span className="limits-reset num">{row.reset}</span>}
    </div>
  )
}

interface EngineLineProps {
  engine: AgentEngine
  row: LimitRow
  hot: boolean
  onOpen: () => void
}

export function EngineLine({ engine, row, hot, onOpen }: EngineLineProps): React.JSX.Element {
  const Mark = ENGINE_MARK[engine]
  const name = ENGINE_NAME[engine]
  return (
    <div
      className={`eng-row${hot ? ' warn' : ''}`}
      role="button"
      tabIndex={0}
      data-tip={rowTitle(row)}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return
        e.preventDefault()
        onOpen()
      }}
    >
      <Mark className="em" aria-hidden="true" />
      <span className="nm">{name}</span>
      <span className="pct num">{row.pct}%</span>
      <span className="mtr-bar">
        <i style={{ width: `${row.pct}%` }} />
      </span>
      {row.reset !== undefined && <span className="limits-reset num">{row.reset}</span>}
    </div>
  )
}
