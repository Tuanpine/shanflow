// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useState } from 'react'
import { copyText } from '../../components/lib/clipboard'
import { FactDot } from '../../components/lib/FactDot'
import { CopyGlyph } from '../../components/sidebar/menu-glyphs'
import { stepsOf, type HistoryVM } from './historyModel'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export function commitWhen(at: number, now = new Date()): string {
  const d = new Date(at)
  const year = d.getFullYear() === now.getFullYear() ? '' : ` ${d.getFullYear()}`
  const hm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
  return `${d.getDate()} ${MONTHS[d.getMonth()]}${year}, ${hm}`
}

function CopyHash({ hash }: { hash: string }): React.JSX.Element {
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (!copied) return
    const t = setTimeout(() => setCopied(false), 1400)
    return () => clearTimeout(t)
  }, [copied])
  if (copied) return <span className="cb-copied">Copied</span>
  return (
    <button
      className="cb-ib"
      data-tip="Copy hash"
      aria-label="Copy hash"
      onClick={() => void copyText(hash).then((ok) => ok && setCopied(true))}
    >
      <CopyGlyph />
    </button>
  )
}

function StepButton({ dir, on, onStep }: { dir: 1 | -1; on: boolean; onStep: () => void }): React.JSX.Element {
  const label = dir === -1 ? 'Newer commit' : 'Older commit'
  return (
    <button className="cb-ib" data-tip={label} aria-label={label} disabled={!on} onClick={onStep}>
      <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
        <path d={dir === -1 ? 'M8 12.5v-9M4.5 7 8 3.5 11.5 7' : 'M8 3.5v9M4.5 9 8 12.5 11.5 9'} />
      </svg>
    </button>
  )
}

export function CommitBlock({ history }: { history: HistoryVM }): React.JSX.Element | null {
  const h = history.state
  const c = h?.shown
  const [all, setAll] = useState(false)
  useEffect(() => setAll(false), [c?.hash])
  if (!h || !c) return null
  const steps = stepsOf(h)
  return (
    <div className="commit-block">
      <div className="cb-subj">{c.subject}</div>
      <div className="cb-meta">
        <span className="who">{c.author}</span>
        <span>
          <FactDot />
        </span>
        <span className="when">{commitWhen(c.at)}</span>
        <span className="cb-acts">
          <CopyHash hash={c.hash} />
          <StepButton dir={-1} on={steps.newer} onStep={() => history.step(-1)} />
          <StepButton dir={1} on={steps.older} onStep={() => history.step(1)} />
        </span>
      </div>
      {c.body && (
        <p className={`cb-body${all ? ' all' : ''}`} onClick={() => setAll((a) => !a)}>
          {c.body}
        </p>
      )}
    </div>
  )
}
