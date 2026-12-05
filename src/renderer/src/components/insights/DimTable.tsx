// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { formatTokens, cacheHitPct } from '../../store'

const LOW_N = 5

export interface DimRow {
  key: string
  name: React.ReactNode
  tokens: number
  inputTokens: number
  outputTokens: number
  cacheReadInputTokens: number
  sessions: number
}

function WarmCell({ r }: { r: DimRow }): React.JSX.Element {
  if (r.inputTokens <= 0) return <td className="num nodata">—</td>
  return <td className="num">{cacheHitPct(r.cacheReadInputTokens, r.inputTokens)}</td>
}

function Row({ r, top, warm }: { r: DimRow; top: number; warm: boolean }): React.JSX.Element {
  const lowN = r.sessions < LOW_N
  return (
    <tr className={lowN ? 'lown' : undefined}>
      <td>{r.name}</td>
      <td className="shcell">
        <div className={`hbar${lowN ? '' : ' sig'}`}>
          <i style={{ width: `${Math.max(2, Math.round((r.tokens / top) * 100))}%` }} />
        </div>
      </td>
      <td className="num io">{formatTokens(r.inputTokens)}</td>
      <td className="num io">{formatTokens(r.outputTokens)}</td>
      {warm && <WarmCell r={r} />}
      <td className="num">
        {r.sessions}
        {lowN && (
          <span className="tag-lown" data-tip="Fewer than 5">
            Low n
          </span>
        )}
      </td>
    </tr>
  )
}

export function DimTable({ head, rows, warm }: { head: string; rows: DimRow[]; warm: boolean }): React.JSX.Element {
  const top = Math.max(1, ...rows.map((r) => r.tokens))
  return (
    <table className="table bymodel">
      <thead>
        <tr>
          <th>{head}</th>
          <th>Share</th>
          <th className="num">In</th>
          <th className="num">Out</th>
          {warm && <th className="num">Warm</th>}
          <th className="num">n</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <Row key={r.key} r={r} top={top} warm={warm} />
        ))}
      </tbody>
    </table>
  )
}
