// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { memo } from 'react'
import type { LineRange } from '../../fileviewer/fileFind'
import { DiffText, type Line } from '../../components/diff/diffTokens'
import { FactDot } from '../../components/lib/FactDot'
import type { Row } from './rows'
import { foldStep } from './model'

export type PaneSide = 'l' | 'r' | 'u'

export interface RowCtx {
  side: PaneSide
  tok: (text: string) => Line
  cur: number
  keep?: { isOut: (b: number) => boolean; toggle: (b: number) => void } | undefined
  isOut: (b: number) => boolean
  openAt?: ((n: number) => void) | undefined
  onFold: (key: string, count: number) => void
  onPick: (b: number) => void
}

const FoldIcon = (): React.JSX.Element => (
  <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 4.5 6 2l3 2.5M3 7.5 6 10l3-2.5" />
  </svg>
)

function Keep({ b, ctx }: { b: number; ctx: RowCtx }): React.JSX.Element | null {
  if (!ctx.keep) return null
  const out = ctx.keep.isOut(b)
  return (
    <>
      <button
        type="button"
        className={`keep hk${out ? '' : ' on'}`}
        role="checkbox"
        aria-checked={!out}
        data-tip="Include change"
        aria-label={`Include change ${b + 1} in the commit`}
        onMouseDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.stopPropagation()
          ctx.keep!.toggle(b)
        }}
      >
        <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth={2.2}>
          <path d="M2 6.5L4.8 9 10 3.5" />
        </svg>
      </button>
      {out && ctx.side === 'l' && <LeftOut />}
    </>
  )
}

const LeftOut = (): React.JSX.Element => <span className="lo-tag">Left out</span>

function Num({ n, ctx }: { n: number | undefined; ctx: RowCtx }): React.JSX.Element {
  if (n == null || !ctx.openAt) return <span className="g">{n ?? ''}</span>
  return (
    <span
      className="g open"
      data-tip={`Open at line ${n}`}
      onClick={(e) => {
        e.stopPropagation()
        ctx.openAt!(n)
      }}
    >
      {n}
    </span>
  )
}

function rowClass(r: Row, ctx: RowCtx): string {
  if (r.k === 'fold') return `r fold${r.expandable ? '' : ' fixed'}`
  const b = r.b
  const base = r.k === 'nil' ? `r z nil k-${r.band}` : `r${r.band ? ` ${r.band}` : ''}`
  if (b == null) return base
  return `${base} blk${b === ctx.cur ? ' cur' : ''}${ctx.isOut(b) ? ' left-out' : ''}`
}

type LineRow = Extract<Row, { k: 'line' }>
type FoldRowData = Extract<Row, { k: 'fold' }>

export const PaneRow = memo(function PaneRow({
  r,
  ctx,
  marks,
  hit
}: {
  r: Row
  ctx: RowCtx
  marks?: LineRange[] | undefined
  hit?: string | undefined
}): React.JSX.Element {
  const cls = hit ? `${rowClass(r, ctx)} ${hit}` : rowClass(r, ctx)
  if (r.k === 'fold') return <FoldRow r={r} cls={cls} ctx={ctx} />
  if (r.k === 'nil')
    return (
      <div className={cls} data-b={r.b}>
        {ctx.side === 'l' && (
          <span className="gut">
            <span className="chk">{ctx.keep && <Keep b={r.b} ctx={ctx} />}</span>
            <span className="g" />
          </span>
        )}
      </div>
    )
  return <CodeRow r={r} cls={cls} ctx={ctx} marks={marks} />
})

export function EmptyGut({ side, className = '' }: { side: RowCtx['side']; className?: string }): React.JSX.Element {
  return (
    <span className={`gut${className && ` ${className}`}`}>
      {side !== 'r' && <span className="chk" />}
      {side === 'u' && <span className="g o" />}
      <span className="g" />
    </span>
  )
}

export function TailRow({ side }: { side: RowCtx['side'] }): React.JSX.Element {
  const gut = <EmptyGut side={side} />
  return (
    <div className="r tail" aria-hidden>
      {side === 'l' && <span className="tx" />}
      {gut}
      {side !== 'l' && <span className="tx" />}
    </div>
  )
}

function FoldRow({ r, cls, ctx }: { r: FoldRowData; cls: string; ctx: RowCtx }): React.JSX.Element {
  const label = (
    <span className="tx">
      <FoldIcon />
      {r.count} unchanged line{r.count === 1 ? '' : 's'}
      {r.scope && (
        <>
          <FactDot />
          <span className="fold-scope">{r.scope}</span>
        </>
      )}
    </span>
  )
  const gut = (
    <span className="gut">
      {ctx.side === 'u' && <span className="g o" />}
      <span className="g" />
    </span>
  )
  const row = (
    <>
      {ctx.side === 'l' ? label : gut}
      {ctx.side === 'l' ? gut : label}
    </>
  )
  if (!r.expandable) return <div className={cls}>{row}</div>
  const step = foldStep(r.count)
  const open = (el: HTMLElement): void => {
    el.closest<HTMLElement>('.pane')?.focus({ preventScroll: true })
    ctx.onFold(r.key, r.count)
  }
  return (
    <div
      className={cls}
      role="button"
      tabIndex={ctx.side === 'l' ? -1 : 0}
      aria-label={`Show ${step} unchanged line${step === 1 ? '' : 's'}`}
      data-tip={step < r.count ? `Show ${step} more lines` : 'Show lines'}
      onClick={(e) => open(e.currentTarget)}
      onKeyDown={(e) => {
        if ((e.key !== 'Enter' && e.key !== ' ') || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return
        e.preventDefault()
        open(e.currentTarget)
      }}
    >
      {row}
    </div>
  )
}

function CodeRow({
  r,
  cls,
  ctx,
  marks
}: {
  r: LineRow
  cls: string
  ctx: RowCtx
  marks: LineRange[] | undefined
}): React.JSX.Element {
  const b = r.b
  const pick = b != null ? () => ctx.onPick(b) : undefined
  const chk = <span className="chk">{r.top && b != null && ctx.keep && <Keep b={b} ctx={ctx} />}</span>
  const tx = (
    <span className="tx">
      {r.sign && <span className="sg">{r.sign}</span>}
      <DiffText tokens={ctx.tok(r.text)} marks={marks} emph={r.emph} />
    </span>
  )
  if (ctx.side === 'l')
    return (
      <div className={cls} data-b={b} onClick={pick}>
        {tx}
        <span className="gut">
          {chk}
          <span className="g">{r.o ?? ''}</span>
        </span>
      </div>
    )
  if (ctx.side === 'r')
    return (
      <div className={cls} data-b={b} onClick={pick}>
        <span className="gut">
          <Num n={r.n} ctx={ctx} />
        </span>
        {tx}
      </div>
    )
  return (
    <div className={cls} data-b={b} onClick={pick}>
      <span className="gut">
        {chk}
        <span className="g o">{r.o ?? ''}</span>
        <Num n={r.n} ctx={ctx} />
      </span>
      {tx}
      {r.top && b != null && ctx.keep?.isOut(b) && <LeftOut />}
    </div>
  )
}
