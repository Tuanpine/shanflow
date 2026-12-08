// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useMemo, type CSSProperties } from 'react'
import type { DiffLine } from '@shared/protocol'
import { MarkdownText } from '../thread/MarkdownText'
import { selectSplitSide } from './splitSelect'
import { mdBlocks } from './mdBlocks'

function MdBody({ text, indent }: { text: string; indent: number }) {
  const style = indent ? ({ '--mdd-in': indent } as CSSProperties) : undefined
  return (
    <div className="mdd-md" style={style}>
      <MarkdownText text={text} doc />
    </div>
  )
}

function Row({ kind, text, indent }: { kind: 'ctx' | 'add' | 'del'; text: string; indent: number }) {
  return (
    <div className={`mdd-row ${kind}`}>
      <span className="mdd-sign">{kind === 'add' ? '+' : kind === 'del' ? '−' : ''}</span>
      <div className="mdd-body">
        <MdBody text={text} indent={indent} />
      </div>
    </div>
  )
}

const shown = (text: string): boolean => text.trim() !== ''

export function MdDiff({ hunks }: { hunks: DiffLine[] }) {
  const blocks = useMemo(() => mdBlocks(hunks), [hunks])
  return (
    <div className="md-preview md-rich">
      {blocks.map((b, i) =>
        b.kind === 'hunk' ? (
          <div className="mdd-row hunk" key={i}>
            <span className="mdd-sign" />
            <div className="mdd-body">{b.text}</div>
          </div>
        ) : b.kind === 'ctx' ? (
          <Row key={i} kind="ctx" text={b.text} indent={b.indent} />
        ) : (
          <div key={i}>
            {shown(b.old) && <Row kind="del" text={b.old} indent={b.indent} />}
            {shown(b.new) && <Row kind="add" text={b.new} indent={b.indent} />}
          </div>
        )
      )}
    </div>
  )
}

function Cell({ side, kind, text, indent }: { side: 'l' | 'r'; kind: string; text: string; indent: number }) {
  return (
    <div className={`mdd-scell ${side} ${shown(text) ? kind : 'blank'}`}>
      {shown(text) && <MdBody text={text} indent={indent} />}
    </div>
  )
}

export function MdSplitDiff({ hunks }: { hunks: DiffLine[] }) {
  const blocks = useMemo(() => mdBlocks(hunks), [hunks])
  return (
    <div className="md-preview md-rich split" onMouseDown={selectSplitSide}>
      {blocks.map((b, i) =>
        b.kind === 'hunk' ? (
          <div className="mdd-srow hunk" key={i}>
            <div className="mdd-scell full">{b.text}</div>
          </div>
        ) : (
          <div className="mdd-srow" key={i}>
            <Cell side="l" kind={b.kind === 'chg' ? 'del' : ''} text={b.kind === 'chg' ? b.old : b.text} indent={b.indent} />
            <Cell side="r" kind={b.kind === 'chg' ? 'add' : ''} text={b.kind === 'chg' ? b.new : b.text} indent={b.indent} />
          </div>
        )
      )}
    </div>
  )
}
