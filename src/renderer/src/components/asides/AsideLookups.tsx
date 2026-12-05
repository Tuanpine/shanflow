// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AsideLookup, AsideLookupAnswer } from '@shared/protocol'
import { useStore } from '../../store'
import type { AsideEntry } from '../../store/types'
import { openLinkInApp } from '../browser/openLink'
import { Band } from '../thread/turn/Band'
import { DcHead, DecisionCard } from '../thread/gates/DecisionCard'
import { SiteWell } from '../thread/gates/approval-bodies'
import { AllowSplit } from '../thread/gates/AllowSplit'
import { fmtDuration } from '../lib/format'
import { ENTER, ESC, ownKeyTip } from '../lib/keyHint'
import { useNow } from '../lib/useNow'
import { LookupGlyph } from './asideGlyphs'
import { fmtAsideCost, liveVerb, trailOf } from './asideFormat'

function TrailItem({ lookup }: { lookup: AsideLookup }) {
  const openFile = useStore((s) => s.openFile)
  const body = (
    <>
      <LookupGlyph kind={lookup.kind} />
      {lookup.label}
    </>
  )
  if (lookup.state === 'declined')
    return (
      <span className="lk no" data-tip="Not allowed">
        {body}
      </span>
    )
  if (lookup.kind === 'search')
    return (
      <span className="lk" data-tip={lookup.target}>
        {body}
      </span>
    )
  const open = lookup.kind === 'file' ? () => openFile(lookup.target) : () => openLinkInApp(lookup.target)
  return (
    <button type="button" className="lk" data-tip={lookup.target} onClick={open}>
      {body}
    </button>
  )
}

export function AsideTrail({ lookups }: { lookups: AsideLookup[] }) {
  const shown = trailOf(lookups)
  if (!shown.length) return null
  return (
    <div className="a-trail">
      Looked up
      {shown.map((l) => (
        <TrailItem key={`${l.kind}${l.label}${l.state}`} lookup={l} />
      ))}
    </div>
  )
}

export function AsideWebCard({ sessionId, lookup }: { sessionId: string; lookup: AsideLookup }) {
  const answer = useStore((s) => s.answerAsideLookup)
  const pick = (a: AsideLookupAnswer) => () => answer(sessionId, lookup.id, a)
  if (lookup.kind === 'search')
    return (
      <DecisionCard className="aside-card">
        <DcHead kind="search">Search the web?</DcHead>
        <div className="dc-well">{lookup.target}</div>
        <div className="dc-acts">
          <button
            type="button"
            className="dc-btn primary"
            data-tip="This side chat only"
            {...ownKeyTip(ENTER)}
            onClick={pick('session')}
          >
            Allow
          </button>
          <button
            type="button"
            className="dc-btn"
            data-tip="Answer without it"
            {...ownKeyTip(ESC)}
            onClick={pick('deny')}
          >
            Don&rsquo;t allow
          </button>
        </div>
      </DecisionCard>
    )
  const site = { lead: 'Allow this site', tail: '' }
  const items = [
    {
      key: 'once',
      label: 'Allow once',
      line: { lead: 'Allow this page', tail: ' this time only' },
      pick: pick('once')
    },
    { key: 'turn', label: 'Allow this turn', line: { ...site, tail: ' until this turn ends' }, pick: pick('turn') }
  ]
  const primary = {
    key: 'session',
    label: 'Allow this session',
    line: { ...site, tail: ' in this side chat' },
    pick: pick('session')
  }
  return (
    <DecisionCard className="aside-card">
      <DcHead kind="shield">Allow Claude to use this website?</DcHead>
      <SiteWell url={lookup.target} />
      <div className="dc-acts">
        <AllowSplit primary={primary} items={items} primaryAttrs={ownKeyTip(ENTER)} />
        <button type="button" className="dc-btn" data-tip="Deny" {...ownKeyTip(ESC)} onClick={pick('deny')}>
          Deny
        </button>
      </div>
    </DecisionCard>
  )
}

export function AsideStatus({ entry }: { entry: AsideEntry }) {
  const card = entry.lookups.find((l) => l.state === 'asking')
  const now = useNow(!card)
  const secs = fmtDuration(Math.max(0, Math.floor((now - entry.askedAt!) / 1000)))
  const meta = entry.spent ? `${fmtAsideCost(entry.spent)} tokens · ${secs}` : secs
  if (card) {
    const why = `permission: ${card.kind === 'search' ? 'web search' : card.label}`
    return <Band state="awaiting" word={null} meta={meta} held={{ what: 'Waiting on you', why }} />
  }
  const verb = liveVerb(entry.lookups)
  return <Band state="working" word={verb && <span className="crest">{verb}</span>} meta={meta} />
}
