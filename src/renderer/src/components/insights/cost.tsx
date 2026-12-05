// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { UnpricedSlice } from '@shared/protocol'
import { formatTokens } from '../../store'

const USD = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })

export const fmtUsd = (usd: number): string => USD.format(usd)

function listed(parts: string[]): string {
  return parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}`
}

export function unpricedNote(unpriced: readonly UnpricedSlice[]): string | null {
  if (unpriced.length === 0) return null
  const what = listed(unpriced.map((u) => `${formatTokens(u.tokens)} on ${u.model}`))
  return `Leaves out ${what}: no list price`
}

export function CostFigure({ usd, unpriced }: { usd: number; unpriced: readonly UnpricedSlice[] }): React.JSX.Element {
  const note = unpricedNote(unpriced)
  return (
    <>
      {fmtUsd(usd)}
      {note && (
        <span className="part" data-tip={note}>
          +
        </span>
      )}
    </>
  )
}
