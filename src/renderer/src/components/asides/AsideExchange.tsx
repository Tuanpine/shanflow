// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useStore } from '../../store'
import type { Aside, AsideEntry } from '../../store/types'
import { MarkdownText } from '../thread'
import { IconCopyButton } from '../thread/prose/CopyButton'
import { InlineImage } from '../thread/prose/InlineImage'
import { MagnifyGlyph } from './asideGlyphs'
import { AsideStatus, AsideTrail, AsideWebCard } from './AsideLookups'
import { fmtAsideCost, labelHeads, partialAnswer, splitNeeds } from './asideFormat'
import { Facts } from '../lib/FactDot'

function AnswerText({ text, digest, streaming, revealKey }: { text: string; digest: boolean; streaming: boolean; revealKey: string }) {
  if (!digest) return <MarkdownText text={text} streaming={streaming} revealKey={revealKey} />
  const [before, needs, after] = splitNeeds(text)
  if (!needs) return <MarkdownText text={labelHeads(text)} streaming={streaming} revealKey={revealKey} />
  return (
    <>
      {before.trim() && <MarkdownText text={labelHeads(before)} />}
      <div className="needs">
        <MarkdownText text={labelHeads(needs, false)} />
      </div>
      {after.trim() && <MarkdownText text={labelHeads(after, false)} streaming={streaming} />}
    </>
  )
}

function Answer({ id, entry, digest }: { id: string; entry: AsideEntry; digest: boolean }) {
  const live = !!entry.askId
  const busy = entry.lookups.some((l) => l.state === 'asking' || l.state === 'reading')
  const text = live ? (busy ? '' : partialAnswer(entry.partial)) : entry.answer
  if (!text) return null
  return (
    <div className="assist aside-a" aria-busy={live || undefined}>
      <div className="content">
        <AnswerText text={text} digest={digest} streaming={live} revealKey={id} />
      </div>
    </div>
  )
}

function AnswerFoot({ sessionId, asideId, entry }: { sessionId: string; asideId: string; entry: AsideEntry }) {
  const openMagnify = useStore((s) => s.openMagnify)
  const said = [entry.stopped && 'Stopped', entry.tokens && `${fmtAsideCost(entry.tokens)} tokens`].filter(Boolean).join(' · ')
  return (
    <div className="a-foot">
      {said && (
        <span className="said">
          <Facts text={said} />
        </span>
      )}
      {entry.answer && (
        <span className="tail-acts">
          <IconCopyButton className="tail-act" label="Copy answer" tip="Copy answer" getText={() => entry.answer!} />
        </span>
      )}
      {entry.answer && (
        <button
          className="magnify"
          aria-label="Expand answer"
          data-tip="Expand"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => openMagnify({ sessionId, who: 'aside', text: entry.answer!, id: asideId })}
        >
          <MagnifyGlyph />
        </button>
      )}
    </div>
  )
}

function InFlight({ sessionId, entry }: { sessionId: string; entry: AsideEntry }) {
  const card = entry.lookups.find((l) => l.state === 'asking')
  return card ? <AsideWebCard sessionId={sessionId} lookup={card} /> : null
}

function Settled({ sessionId, aside, entry, last }: { sessionId: string; aside: Aside; entry: AsideEntry; last: boolean }) {
  const retry = useStore((s) => s.retryAside)
  if (entry.failed)
    return (
      <div className="aside-err">
        Couldn&rsquo;t answer
        {last && (
          <button type="button" className="retry" onClick={() => retry(sessionId, aside.id)}>
            Try again
          </button>
        )}
      </div>
    )
  return <AnswerFoot sessionId={sessionId} asideId={aside.id} entry={entry} />
}

export function AsideExchange({ sessionId, aside, index }: { sessionId: string; aside: Aside; index: number }) {
  const entry = aside.exchanges[index]!
  const digest = aside.scope.kind === 'explain'
  return (
    <>
      {!!entry.images?.length && (
        <div className="pc-imgs aside-imgs">
          {entry.images.map((im, i) => (
            <InlineImage key={i} src={`data:${im.mediaType};base64,${im.data}`} />
          ))}
        </div>
      )}
      {!(digest && index === 0) && (entry.question || entry.quote) && (
        <div className="aside-q">
          {entry.quote && (
            <span className="quote">
              <span className="q-text">{entry.quote}</span>
            </span>
          )}
          {entry.question}
        </div>
      )}
      <AsideTrail lookups={entry.lookups} />
      {entry.askId && <InFlight sessionId={sessionId} entry={entry} />}
      <Answer id={`${aside.id}:${index}`} entry={entry} digest={digest} />
      {entry.askId ? (
        <AsideStatus entry={entry} />
      ) : (
        <Settled sessionId={sessionId} aside={aside} entry={entry} last={index === aside.exchanges.length - 1} />
      )}
    </>
  )
}
