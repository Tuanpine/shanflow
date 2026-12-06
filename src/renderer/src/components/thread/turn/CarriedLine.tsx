// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useState } from 'react'
import type { AgentEngine, CarriedEntry, CarriedFrom } from '@shared/protocol'
import { ENGINE_NAME } from '@shared/codex'
import { useStore, type ThreadItem } from '../../../store'
import { MarkdownText } from '../MarkdownText'
import { useThreadSession } from '../thread-engine'
import { CompactChevron } from './CompactionDivider'
import { Facts } from '../../lib/FactDot'

type CarriedItem = Extract<ThreadItem, { role: 'carried' }>

const LEFT_OUT: Record<AgentEngine, string> = {
  claude: 'thinking · images · edits as file names only · long tool output shortened',
  codex: 'long tool output shortened',
  antigravity: 'thinking · long tool output shortened'
}

const turns = (n: number): string => `${n} ${n === 1 ? 'turn' : 'turns'}`

export function carriedAmount(entries: CarriedEntry[], facts: CarriedFrom | undefined): string {
  if (!facts) return turns(entries.filter((e) => e.kind === 'prompt').length)
  return `${facts.summary ? 'summary + ' : ''}${turns(facts.turns)}${facts.omitted ? ` · ${facts.omitted} omitted` : ''}`
}

export function withGap(entries: CarriedEntry[], omitted: number): CarriedEntry[] {
  if (!omitted || entries.some((e) => e.kind === 'gap')) return entries
  const at = entries[0]?.kind === 'summary' ? 1 : 0
  return [...entries.slice(0, at), { kind: 'gap', count: omitted }, ...entries.slice(at)]
}

function Entry({ entry }: { entry: CarriedEntry }) {
  switch (entry.kind) {
    case 'prompt':
      return <div className="u">{entry.text}</div>
    case 'answer':
      return (
        <div className="a">
          <MarkdownText text={entry.text} />
        </div>
      )
    case 'tool':
      return <div className="tl">{entry.text}</div>
    case 'summary':
      return (
        <div className="sum">
          <b>Summary of earlier history</b>
        </div>
      )
    case 'gap':
      return <div className="gap">{entry.count} earlier {entry.count === 1 ? 'turn' : 'turns'} omitted</div>
  }
}

function FromRow({ facts }: { facts: CarriedFrom }) {
  const source = useStore((s) => s.sessions.find((x) => x.id === facts.sessionId) ?? s.archivedSessions.find((x) => x.id === facts.sessionId))
  const openSearchHit = useStore((s) => s.openSearchHit)
  return (
    <>
      <dt>From</dt>
      <dd>
        {source ? (
          <button type="button" className="cf-link" onClick={() => void openSearchHit(source.id)}>
            {source.title}
          </button>
        ) : (
          facts.title
        )}
      </dd>
    </>
  )
}

export function CarriedLine({ item }: { item: CarriedItem }) {
  const sessionId = useThreadSession()
  const facts = useStore((s) => s.sessions.find((x) => x.id === sessionId)?.carried)
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" className={`compact-mark${open ? ' is-open' : ''}`} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <span className="cm-t">
          <span className="cm-w">Carried from {ENGINE_NAME[item.from]}</span>
          <span className="cm-sep" />
          <span className="cm-n">
            <span>
              <Facts text={carriedAmount(item.entries, facts)} />
            </span>
          </span>
          <CompactChevron />
        </span>
      </button>
      {open && (
        <div className="compact-sum carry">
          <div className="cs-body">
            <dl className="cf">
              {facts && <FromRow facts={facts} />}
              <dt>Left out</dt>
              <dd>
                <Facts text={LEFT_OUT[item.from]} />
              </dd>
            </dl>
            <div className="ct">
              {withGap(item.entries, facts?.omitted ?? 0).map((entry, i) => (
                <Entry key={i} entry={entry} />
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  )
}
