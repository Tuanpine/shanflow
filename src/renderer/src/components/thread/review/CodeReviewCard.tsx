// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useState, type ReactNode } from 'react'
import type { CodeReview, CodeReviewItem, CodeReviewTarget } from '@shared/protocol'
import { findingMeta, fixMessage, reviewSentence } from '@shared/code-review'
import { CodeReviewGlyph } from '../../icons'
import { withCode } from '../../lib/withCode'
import { SeatToggle } from '../gates/QuestionPrompt'
import { useThreadSession } from '../thread-engine'
import { useStore } from '../../../store'
import { dismissFinding, dismissedFlag, plural, restoreDismissed, sendCodeReview, tally, useThreadReviews } from './code-reviews'
import { useAwayBranch } from './away'
import { FindingRow } from './FindingRow'

function targetWords(t: CodeReviewTarget | undefined): string[] {
  if (!t) return []
  if (t.kind === 'uncommitted') return ['uncommitted changes']
  return [t.kind === 'branch' ? t.branch : `commit ${t.sha.slice(0, 7)}`]
}

const isLeft = (it: CodeReviewItem): boolean =>
  it.status === 'open' || it.status === 'skipped' || it.status === 'fixing'

function Head({ aside, icon, toggle }: { aside: string[]; icon?: ReactNode; toggle?: ReactNode }) {
  return (
    <div className="cr-h">
      {icon ?? <CodeReviewGlyph />}
      Code review
      {aside.length > 0 && <span className="cr-aside">· {aside.join(' · ')}</span>}
      {toggle}
    </div>
  )
}

function Clean() {
  const tick = (
    <svg className="ic ok" viewBox="0 0 16 16" fill="none" strokeWidth={1.4} aria-hidden="true">
      <circle cx="8" cy="8" r="6" />
      <path d="M5.3 8.2l1.8 1.8 3.6-3.8" />
    </svg>
  )
  return <Head aside={['No issues found']} icon={tick} />
}

interface CardState {
  shown: CodeReviewItem[]
  gone: number
  left: CodeReviewItem[]
  fixing: number
  shut: boolean
  again: boolean
  aside: string[]
}

function cardState(review: CodeReview, dismissed: readonly string[], latest: boolean): CardState {
  const shown = review.items.filter((it) => !dismissed.includes(dismissedFlag(review.key, it.id)))
  const gone = review.items.length - shown.length
  const left = shown.filter(isLeft)
  const fixing = shown.filter((it) => it.status === 'fixing').length
  const shut = !latest || left.length === 0
  const count =
    fixing > 0
      ? `fixing ${fixing} of ${shown.length}`
      : left.length < shown.length
        ? `${left.length} of ${shown.length} left`
        : plural(shown.length, 'finding')
  const aside = shut ? [tally(shown, gone)] : [...targetWords(review.target), count]
  return { shown, gone, left, fixing, shut, again: latest && shut && review.items.length > 0, aside }
}

export function CodeReviewCard({ reviewKey, hold }: { reviewKey?: string | undefined; hold?: boolean }) {
  return reviewKey ? <Card reviewKey={reviewKey} hold={hold} /> : null
}

function Card({ reviewKey, hold }: { reviewKey: string; hold?: boolean | undefined }) {
  const sessionId = useThreadSession()
  const { reviews, dismissed } = useThreadReviews(sessionId)
  const review = reviews.find((r) => r.key === reviewKey)
  const { away, known } = useAwayBranch(sessionId, review?.target)
  const [listOpen, setListOpen] = useState<boolean>()
  if (!review) return null
  const st = cardState(review, dismissed, reviews.at(-1) === review)
  const list = listOpen ?? !st.shut
  const quiet = (st.shut && !st.again) || !review.items.length
  const send = (text: string, what: string): void => sendCodeReview(sessionId, review.key, text, what)
  const walk = (id?: string): void =>
    void useStore.getState().walkFindings(sessionId, { ...review, items: st.shown }, id)
  return (
    <div
      className={`dc cr-card${quiet ? ' shut' : ''}${hold ? ' drain-hold' : ''}`}
      role="group"
      aria-label="Code review"
      data-review-key={review.key}
    >
      {review.items.length ? (
        <Head aside={st.aside} toggle={<SeatToggle shut={!list} onToggle={() => setListOpen(!list)} />} />
      ) : (
        <Clean />
      )}
      {list && review.items.length > 0 && (
        <ReviewList review={review} st={st} canFix={known && !away && !st.fixing} away={away} send={send} walk={walk} />
      )}
      {!st.shut && <CardActions st={st} away={away} canFix={known} send={send} walk={walk} />}
      {st.again && (
        <div className="dc-acts">
          <button className="dc-btn" onClick={() => send(reviewSentence(review.target ?? UNCOMMITTED), 'again')}>
            Review again
          </button>
        </div>
      )}
    </div>
  )
}

const UNCOMMITTED: CodeReviewTarget = { kind: 'uncommitted' }

type Send = (text: string, what: string) => void
type Walk = (id?: string) => void

function CardActions({
  st,
  away,
  canFix,
  send,
  walk
}: {
  st: CardState
  away: string | undefined
  canFix: boolean
  send: Send
  walk: Walk
}) {
  return (
    <>
      {away && <p className="cr-foot">Switch to {away} to fix these.</p>}
      <div className="dc-acts">
        {canFix && !away && !st.fixing && (
          <button className="dc-btn primary" onClick={() => send(fixMessage(st.left), 'fix-all')}>
            {st.left.length < st.shown.length ? 'Fix' : 'Fix all'}
          </button>
        )}
        <button className="dc-btn" onClick={() => walk()}>
          Walk through
        </button>
      </div>
    </>
  )
}

function ReviewList({
  review,
  st,
  canFix,
  away,
  send,
  walk
}: {
  review: CodeReview
  st: CardState
  canFix: boolean
  away: string | undefined
  send: Send
  walk: Walk
}) {
  const [openId, setOpenId] = useState<string>()
  const acts = (it: CodeReviewItem): boolean => !st.shut && it.status !== 'fixing' && isLeft(it)
  return (
    <div className="cr-list">
      {st.shown.map((it) => (
        <FindingRow
          key={it.id}
          item={it}
          away={away}
          open={openId === it.id}
          onToggle={() => setOpenId(openId === it.id ? undefined : it.id)}
        >
          <Finding item={it}>
            {acts(it) && (
              <>
                {canFix && st.shown.length > 1 && (
                  <button className="dc-btn sm" onClick={() => send(fixMessage([it]), 'fix')}>
                    Fix
                  </button>
                )}
                <button className="dc-btn sm" onClick={() => walk(it.id)}>
                  Show in diff
                </button>
                <button className="dc-btn sm" onClick={() => dismissFinding(review.key, it.id)}>
                  Dismiss
                </button>
              </>
            )}
          </Finding>
        </FindingRow>
      ))}
      {st.gone > 0 && (
        <button className="cr-gone" onClick={() => restoreDismissed(review.key)}>
          {st.gone} dismissed
        </button>
      )}
    </div>
  )
}

function Finding({ item, children }: { item: CodeReview['items'][number]; children?: ReactNode }) {
  const meta = findingMeta(item)
  return (
    <div className={`cr-x${item.priority !== undefined ? ' pri' : ''}`}>
      <div>{withCode(item.summary)}</div>
      {item.failure && <div className="cr-fail">{withCode(item.failure)}</div>}
      {(children || meta) && (
        <div className="dc-acts">
          {children}
          {meta && <span className="cr-meta">{meta}</span>}
        </div>
      )}
    </div>
  )
}
