// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { sessionRoot, type CodeReview, type GitCommit } from '@shared/protocol'
import { findingPath, scopeForTarget, type ReviewTargetScope } from '@shared/code-review'
import { firstOpen } from '../../components/changes/findings'
import { trace } from '../../components/lib/trace'
import type { Slice, StoreGet } from './kit'
import { changesShownAt } from './changes-place'

const log = trace('review')

export interface ReviewWalk {
  sessionId: string
  key: string
  id: string
  hidden: boolean
}

export interface FindingAt {
  sessionId: string
  key: string
  id: string
  file: string
  shown?: string | null | undefined
}

export interface CodeReviewWalkSlice {
  reviewWalk: ReviewWalk | null
  walkFindings(sessionId: string, review: CodeReview, id?: string): Promise<void>
  pickFinding(at: FindingAt): void
  hideFindings(at: Omit<FindingAt, 'file'>): void
}

const api = window.api

const SEEK_PAGES = 20

async function commitOf(sessionId: string, sha: string): Promise<GitCommit> {
  for (let skip = 0, i = 0; i < SEEK_PAGES; i++) {
    const page = await api.gitLog(sessionId, skip).catch(() => ({ commits: [] as GitCommit[], more: false }))
    const hit = page.commits.find((c) => c.hash.startsWith(sha))
    if (hit) return hit
    if (!page.more || !page.commits.length) break
    skip += page.commits.length
  }
  return { hash: sha, parent: null, subject: sha, body: '', author: '', at: 0 }
}

function applyScope(get: StoreGet, sessionId: string, scope: ReviewTargetScope): void {
  const s = get()
  if (s.tmOn) s.leaveTm()
  if (scope.kind === 'commit') return
  s.leaveGitHistory()
  s.clearChangesScope()
  s.setCompareBase(sessionId, scope.kind === 'branch' ? scope.base : null, scope.kind === 'branch' ? scope.branch : undefined)
}

const readerOpen = (get: StoreGet): boolean => get().reviewFull || get().reviewDocked

export const createCodeReviewWalkSlice: Slice<CodeReviewWalkSlice> = (set, get) => ({
  reviewWalk: null,

  walkFindings: async (sessionId, review, id) => {
    const item = id ? review.items.find((it) => it.id === id) : firstOpen(review.items)
    const session = get().sessions.find((x) => x.id === sessionId)
    if (!item || !session) return
    const scope = scopeForTarget(review.target, await api.gitBranch(sessionId).catch(() => null))
    const commit = scope.kind === 'commit' ? await commitOf(sessionId, scope.sha) : undefined
    const file = findingPath(item.file, sessionRoot(session))
    log('walkFindings', { sid: sessionId, scope: scope.kind, id: item.id })
    applyScope(get, sessionId, scope)
    set({ reviewWalk: { sessionId, key: review.key, id: item.id, hidden: false } })
    if (changesShownAt(get()) == null) get().summonTool('changes')
    if (commit) get().showGitCommit(sessionId, commit, file)
    else if (readerOpen(get)) set({ pendingReviewOpen: { file } })
    else void get().openReview({ file })
  },

  pickFinding: ({ sessionId, key, id, file, shown }) => {
    set({ reviewWalk: { sessionId, key, id, hidden: false } })
    if (file === shown) return
    const s = get()
    if (s.gitHistory?.shown) s.openHistoryFile(file)
    else if (readerOpen(get)) set({ pendingReviewOpen: { file } })
    else void s.openReview({ file })
  },

  hideFindings: ({ sessionId, key, id }) => set({ reviewWalk: { sessionId, key, id, hidden: true } })
})
