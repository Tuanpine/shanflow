// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { FindingGlyph } from '../../changes/FindingCount'
import type { ChangesFinding } from '../../changes/findings'

export function FindingLine({ it, onPick }: { it: ChangesFinding; onPick: (id: string) => void }) {
  return (
    <button type="button" className={`crc-fl${it.status === 'fixing' ? ' fixing' : ''}`} data-tip="Show this finding" onClick={() => onPick(it.id)}>
      <FindingGlyph fixing={it.status === 'fixing'} />
      <span className="crc-flt">{it.title}</span>
    </button>
  )
}
