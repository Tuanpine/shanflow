// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { Fragment } from 'react'
import { StatusGlyph } from '../lib/StatusGlyph'
import { ownKeyTip } from '../lib/keyHint'
import { SCOPES, type Scope } from './groups'
import type { Hit, Range } from './match'
import type { Row } from './commandRows'

function Bold({ text, r }: { text: string; r: Range[] | undefined }) {
  if (!r?.length) return <>{text}</>
  let at = 0
  return (
    <>
      {r.map(([a, b]) => {
        const part = (
          <Fragment key={a}>
            {text.slice(at, a)}
            <b>{text.slice(a, b)}</b>
          </Fragment>
        )
        at = b
        return part
      })}
      {text.slice(at)}
    </>
  )
}

function Also({ h }: { h: Hit<Row> }) {
  if (h.word) return <Bold text={h.word} r={h.wr} />
  return h.row.also ? <Bold text={h.row.also} r={h.ar} /> : null
}

interface RowProps {
  h: Hit<Row>
  i: number
  sel: boolean
  onPoint: () => void
  onRun: () => void
}

export function PaletteRow({ h, i, sel, onPoint, onRun }: RowProps) {
  const r = h.row
  return (
    <div
      id={`kb${i}`}
      className={`k-row${sel ? ' sel' : ''}${r.held ? ' held' : ''}`}
      role="option"
      aria-selected={sel}
      aria-disabled={r.held || undefined}
      data-tip={r.tip}
      onMouseMove={onPoint}
      onMouseDown={(e) => {
        e.preventDefault()
        onRun()
      }}
    >
      <span className="k-ico">{r.glyph ? <StatusGlyph glyph={r.glyph} /> : r.icon}</span>
      <span className={r.nameClass ? `k-name ${r.nameClass}` : 'k-name'}>
        <Bold text={r.label} r={h.name} />
      </span>
      <span className="k-also">
        <Also h={h} />
      </span>
      {r.key && <span className="k-key num">{r.key}</span>}
    </div>
  )
}

export function ScopePills({ scope, onPick }: { scope: Scope; onPick: (s: Scope) => void }) {
  return (
    <div className="kb-scopes" role="group" aria-label="Filter results" onMouseDown={(e) => e.preventDefault()}>
      {SCOPES.slice(1).map((x) => (
        <button
          key={x.id}
          type="button"
          tabIndex={-1}
          aria-pressed={scope === x.id}
          data-tip={`${x.sigil ? `Type ${x.sigil} · ` : ''}Cycle`}
          {...ownKeyTip({ key: 'Tab' })}
          onClick={() => onPick(scope === x.id ? 'all' : x.id)}
        >
          {x.name}
        </button>
      ))}
    </div>
  )
}
