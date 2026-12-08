// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useRef, useState } from 'react'
import type { CompactMeta } from '../../../store'
import { fmtBurn } from '../../lib/burn'
import { useCopyFeedback } from '../../lib/clipboard'
import { Crest } from '../actions/Crest'
import { MarkdownText } from '../MarkdownText'
import { ForkButton } from './ForkChooser'
import { usage } from '../../../usage'

type Initiator = NonNullable<CompactMeta['initiator']>

const LINE: Record<Initiator, { word: string; tip?: string }> = {
  manual: { word: 'Compacted', tip: 'Compacted by you' },
  'auto-cap': { word: 'Auto-compacted', tip: 'Hit your auto-compact threshold' },
  'auto-window': { word: 'Auto-compacted', tip: 'Context window was full' },
  'auto-ttl': {
    word: 'Auto-compacted while idle',
    tip: 'Before the cache expired'
  },
  'auto-fill': { word: 'Auto-compacted while idle', tip: 'Context was nearly full' },
  auto: { word: 'Auto-compacted' }
}

const REOPENED = { word: 'Compacted', tip: 'Cause not saved' }

export function compactLine(c?: CompactMeta): { word: string; tip?: string | undefined; sizes?: [string, string] | undefined } {
  const { word, tip } = c?.initiator ? LINE[c.initiator] : REOPENED
  const sizes: [string, string] | undefined =
    c?.preTokens != null && c.postTokens != null ? [fmtBurn(c.preTokens), fmtBurn(c.postTokens)] : undefined
  return { word, tip, sizes }
}

export function compactSummaryBody(text: string): string {
  const body = text
    .replace(/<(system-reminder|analysis)>[\s\S]*?<\/\1>/g, '')
    .replace(/^This session is being continued[^\n]*\n*/, '')
    .replace(/^\s*Summary:\s*\n/, '')
  return body.split(/\n\s*If you need specific details from before compaction/)[0]!.trim()
}

const Arrow = () => (
  <svg viewBox="0 0 10 10" aria-hidden="true">
    <path d="M1.5 5h7M6 2.5 8.5 5 6 7.5" />
  </svg>
)

export const CompactChevron = () => (
  <svg className="cm-chev" viewBox="0 0 8 8" aria-hidden="true">
    <path d="M1.5 3 4 5.5 6.5 3" />
  </svg>
)

export function CompactionDivider({
  compact,
  text,
  forkBefore
}: {
  compact?: CompactMeta | undefined
  text: string
  forkBefore?: string | null | undefined
}) {
  const [open, setOpen] = useState(false)
  const [all, setAll] = useState(false)
  const hovered = useRef(false)
  const hover = (): void => {
    if (hovered.current) return
    hovered.current = true
    usage.count('compaction.viewed', { how: 'hover' })
  }
  const toggle = (): void => {
    if (!open) usage.count('compaction.viewed', { how: 'summary' })
    setOpen(!open)
  }
  const { word, tip, sizes } = compactLine(compact)
  const summary = compactSummaryBody(text)
  const { copied, copy } = useCopyFeedback(() => summary)
  const caption = (
    <span className="cm-t">
      <span className="cm-w">{word}</span>
      {sizes && (
        <>
          <span className="cm-sep" />
          <span className="cm-n">
            {sizes[0]}
            <Arrow />
            {sizes[1]}
          </span>
        </>
      )}
      {summary && <CompactChevron />}
    </span>
  )
  const mark = !summary ? (
    <div className="compact-mark is-plain" data-tip={tip} onPointerEnter={hover}>
      {caption}
    </div>
  ) : (
    <button type="button" className={`compact-mark${open ? ' is-open' : ''}`} data-tip={tip} aria-expanded={open} onPointerEnter={hover} onClick={toggle}>
      {caption}
    </button>
  )
  return (
    <>
      {forkBefore === undefined ? (
        mark
      ) : (
        <div className={`cm-row${open ? ' is-open' : ''}`}>
          <span className="cm-twin" />
          {mark}
          <ForkButton before={forkBefore} anchorId="compaction-line" label="Fork from the summary" tip="Fork from summary" />
        </div>
      )}
      {summary && open && (
        <div className={`compact-sum${all ? ' is-all' : ''}`}>
          <div className="cs-body dc-doc">
            <MarkdownText text={summary} />
          </div>
          <div className="cs-acts">
            <button type="button" onClick={() => setAll((a) => !a)}>
              {all ? 'Show less' : 'Show all'}
            </button>
            <button type="button" data-tip="Copy summary" onClick={copy}>
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
        </div>
      )}
    </>
  )
}

export function LiveCompactionDivider() {
  return (
    <div className="compact-mark is-live" role="status">
      <span className="cm-t">
        <Crest text="Compacting…" active className="cm-w" />
      </span>
    </div>
  )
}
