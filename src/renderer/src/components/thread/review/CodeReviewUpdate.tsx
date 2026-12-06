// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { CodeReviewCall, CodeReviewOutcome } from '@shared/protocol'
import { ToolMark } from '../../icons'
import { activateProps } from '../../lib/activate'
import { prefersReducedMotion } from '../../lib/reducedMotion'
import type { ActionItem } from '../units'
import { useThreadSession } from '../thread-engine'
import { useThreadReviews } from './code-reviews'

const FLASH_MS = 1600
const WORD: Record<CodeReviewOutcome, string> = {
  fixed: 'fixed',
  no_change_needed: 'no change needed',
  skipped: 'skipped'
}

export function outcomeWords(outcomes: NonNullable<CodeReviewCall['outcomes']>): string {
  return (Object.keys(WORD) as CodeReviewOutcome[])
    .map((o) => [outcomes.filter((x) => x.outcome === o).length, WORD[o]] as const)
    .filter(([n]) => n > 0)
    .map(([n, w]) => `${n} ${w}`)
    .join(', ')
}

export function revealReviewCard(key: string): void {
  const el = [...document.querySelectorAll<HTMLElement>('[data-review-key]')].find((e) => e.dataset.reviewKey === key)
  if (!el) return
  el.scrollIntoView({ block: 'center', behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
  el.classList.add('cr-flash')
  setTimeout(() => el.classList.remove('cr-flash'), FLASH_MS)
}

export function CodeReviewUpdate({ item }: { item: ActionItem }) {
  const sessionId = useThreadSession()
  const { reviews } = useThreadReviews(sessionId)
  const key = reviews.find((r) => r.updates.includes(item.id))?.key
  const words = outcomeWords(item.card.codeReview?.outcomes ?? [])
  return (
    <div className="act cr-upd">
      <div className="act-h">
        <ToolMark kind={item.card.kind} tool={item.card.tool} />
        <span className="act-target">
          {key ? (
            <span className="cr-lk" {...activateProps(() => revealReviewCard(key))} data-tip="Show the Code review">
              Updated code review
            </span>
          ) : (
            'Updated code review'
          )}
          {words && <span className="cr-upd-n"> · {words}</span>}
        </span>
      </div>
    </div>
  )
}
