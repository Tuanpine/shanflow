// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { sessionRoot, type CodeReview } from '@shared/protocol'
import { findingPath } from '@shared/code-review'
import { useStore } from '../../../store'
import { latestCodeReview, useCodeReviews } from '../../thread/review/code-reviews'
import { useAwayBranch } from '../../thread/review/away'
import { fileMarks, firstOpen, type ChangesFinding, type FileMark } from '../../changes/findings'

export interface LatestFindings {
  review: CodeReview
  items: ChangesFinding[]
  marks: Map<string, FileMark>
  cur: ChangesFinding | undefined
  hidden: boolean
}

export function useLatestFindings(sessionId: string | null): LatestFindings | null {
  const review = latestCodeReview(useCodeReviews(sessionId ?? ''))
  const root = useStore((s) => {
    const session = s.sessions.find((x) => x.id === sessionId)
    return session ? sessionRoot(session) : ''
  })
  const walk = useStore((s) => (s.reviewWalk?.sessionId === sessionId && s.reviewWalk?.key === review?.key ? s.reviewWalk : null))
  if (!review?.items.length) return null
  const items = review.items.map((it) => ({ ...it, path: findingPath(it.file, root) }))
  const cur = items.find((it) => it.id === walk?.id) ?? firstOpen(items)
  return { review, items, marks: fileMarks(items), cur, hidden: !!walk?.hidden }
}

export interface FindingsView extends LatestFindings {
  away?: string | undefined
  known: boolean
}

export function useFindingsView(sessionId: string | null): FindingsView | null {
  const latest = useLatestFindings(sessionId)
  const { away, known } = useAwayBranch(sessionId ?? '', latest?.review.target)
  return latest && { ...latest, away, known }
}

export const useWalkedPath = (sessionId: string | null): string | undefined => useLatestFindings(sessionId)?.cur?.path
