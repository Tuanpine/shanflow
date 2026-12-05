// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode, type RefObject } from 'react'
import { linkedProjectIds, type MsgCandidate } from '@shared/protocol'
import { relTime, useStore, type ThreadItem } from '../../../store'
import { FilterField } from '../../lib/FilterField'
import { FactDot } from '../../lib/FactDot'
import { UnattendedLine } from './UnattendedLine'
import { useOwnProjectId } from './useOwnProjectId'
import { DcHead, DcRecord, DecisionCard } from './DecisionCard'
import { keyTip } from './approval-copy'
import { cardChoice, cardKeys } from './card-keys'

type DisambItem = Extract<ThreadItem, { role: 'disambiguate' }>

const FILTER_FROM = 6

interface PickFilter {
  many: boolean
  q: string
  needle: string
  shown: MsgCandidate[]
  hi: number
  setQuery: (v: string) => void
  setHi: (i: number) => void
}

function usePickFilter(candidates: MsgCandidate[]): PickFilter {
  const [q, setQ] = useState('')
  const [hi, setHi] = useState(-1)
  const needle = q.trim().toLowerCase()
  const shown = needle
    ? candidates.filter((c) => `${c.title}\n${c.project ?? ''}`.toLowerCase().includes(needle))
    : candidates
  return {
    many: candidates.length > FILTER_FROM,
    q,
    needle,
    shown,
    hi,
    setQuery: (v) => {
      setQ(v)
      setHi(v.trim() ? 0 : -1)
    },
    setHi
  }
}

function onFindKey(e: KeyboardEvent, f: PickFilter): void {
  if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
  e.preventDefault()
  e.stopPropagation()
  f.setHi(e.key === 'ArrowDown' ? Math.min(f.shown.length - 1, f.hi + 1) : Math.max(0, f.hi - 1))
}

function PickFind({ f }: { f: PickFilter }) {
  return (
    <div className="dc-find">
      <FilterField
        placeholder="Filter sessions…"
        aria-label="Filter sessions"
        value={f.q}
        onChange={(e) => f.setQuery(e.target.value)}
        onKeyDown={(e) => onFindKey(e, f)}
      />
    </div>
  )
}

function useHighlightInView(listRef: RefObject<HTMLDivElement | null>, hi: number): void {
  useEffect(() => {
    listRef.current?.querySelector('.dc-cand.hi')?.scrollIntoView?.({ block: 'nearest' })
  }, [listRef, hi])
}

function marked(text: string, needle: string): ReactNode {
  if (!needle) return text
  const low = text.toLowerCase()
  const out: ReactNode[] = []
  let at = 0
  for (let i = low.indexOf(needle); i >= 0; i = low.indexOf(needle, i + needle.length)) {
    out.push(text.slice(at, i), <mark key={i}>{text.slice(i, i + needle.length)}</mark>)
    at = i + needle.length
  }
  out.push(text.slice(at))
  return out
}

function presenceTitle(p: 'running' | 'waiting' | 'idle'): string {
  return p === 'running' ? 'Running' : p === 'waiting' ? 'Waiting on you' : 'Idle'
}

const activeAgo = (at: number): string => {
  const ago = relTime(at)
  return ago === 'now' ? 'active now' : `active ${ago} ago`
}

export function Disambiguation({ item }: { item: DisambItem }) {
  const answer = useStore((s) => s.answerDisambiguation)
  const ownProjectId = useOwnProjectId()
  const linked = useStore((s) => !!ownProjectId && linkedProjectIds(s.projectLinks, ownProjectId).length > 0)
  const listRef = useRef<HTMLDivElement>(null)
  const pending = item.status === 'pending'
  const f = usePickFilter(item.candidates)
  useHighlightInView(listRef, f.hi)

  if (item.status === 'cancelled')
    return (
      <DcRecord kind="send">
        Not sent
        <FactDot />
        <b>#{item.query}</b>
      </DcRecord>
    )
  if (!pending) return null

  const where = linked ? 'this and linked projects' : 'this project'
  return (
    <DecisionCard tone="msg" className="msgcard" aria-label="Which session did you mean?" {...cardKeys()}>
      <DcHead
        kind="send"
        after={
          <span className="aside" data-tip={`Searched ${where}`}>
            #{item.query}
            <FactDot />
            {f.needle
              ? `${f.shown.length} of ${item.candidates.length}`
              : item.unmatched
                ? 'no match'
                : `${item.candidates.length} match${item.candidates.length === 1 ? '' : 'es'}`}
          </span>
        }
      >
        Which session did you mean?
      </DcHead>
      {f.many && <PickFind f={f} />}
      {item.candidates.length > 0 ? (
        <div className={`dc-list${f.many ? ' fixed' : ''}`} ref={listRef}>
          {f.shown.map((c, i) => (
            <button
              key={c.id}
              className={`dc-cand${i === f.hi ? ' hi' : ''}`}
              {...(i < 9 ? keyTip(i + 1, 'Send here') : { 'data-tip': 'Send here' })}
              {...cardChoice(i + 1, i === f.hi ? 'submit' : undefined)}
              onClick={() => answer(item.requestId, c.id)}
            >
              {c.presence && <span className={`dot ${c.presence}`} data-tip={presenceTitle(c.presence)} />}
              <span className="nm">{marked(c.title, f.needle)}</span>
              {c.project && <span className="pj">{c.project}</span>}
              {c.lastActive != null && <span className="when">{activeAgo(c.lastActive)}</span>}
            </button>
          ))}
          {!f.shown.length && <div className="dc-none">No session matches “{f.q.trim()}”</div>}
        </div>
      ) : (
        <div className="dc-note">No other sessions in {where}.</div>
      )}
      <UnattendedLine requestId={item.requestId} safe="Not sent" />
      <div className="dc-acts">
        <button className="dc-btn" {...cardChoice(undefined, 'safe')} onClick={() => answer(item.requestId, null)}>
          Cancel
        </button>
      </div>
    </DecisionCard>
  )
}
