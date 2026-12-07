// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { BranchChanges, BranchInfo, DiffIgnore, DiffLayout, DiffScope, MdView, PrDraft, PrParticipant, RecapMode, VcsState } from '@shared/protocol'
import type { Slice } from './kit'
import {
  changePicks,
  changeSig,
  pruneChangeCuration,
  receiptLine,
  reconcileIncluded,
  toggleChangeState
} from '../../components/review/reviewLogic'
import { trace } from '../../components/lib/trace'
import type { ReaderOpts } from '../../review/ReaderSettingsMenu'

const vcsLog = trace('vcs')
const api = window.api

let branchKey: string | null = null
let branchLoad: { key: string; sig: string; again: boolean } | null = null
let landedBranch: string | null = null

export const scopeKey = (base: string, branch?: string): string => (branch ? `${base}...${branch}` : base)

export interface ReviewPrefs {
  layout: DiffLayout
  scope: DiffScope
  mdView: MdView
  ignore: DiffIgnore
}

export interface ReviewVcs {
  vcs: VcsState | null
  branchChanges: BranchChanges | null
  branchBase: string | null
  included: Set<string>
  leftOutChanges: Record<string, number[]>
  changeSigs: Record<string, string>
  knownPaths: Set<string>
  commitBaseline: Set<string>
  newSinceCommitOpen: number
  commitOpen: boolean
  session: string | null
  message: string
  draftBusy: boolean
  commitBusy: boolean
  prBusy: boolean
  prDraftBusy: boolean
  branches: BranchInfo[] | null
  participants: PrParticipant[] | null
  commitFlash: string | null
  commitError: string | null
  committedCount: number | null
  lastCommitCount: number | null
}

export interface ReviewVcsSlice {
  reviewVcs: ReviewVcs
  reviewPrefs: ReviewPrefs
  readerOpts: ReaderOpts
  toggleReaderOpt(k: keyof ReaderOpts): void

  watchSessionChanges(sessionId: string): void
  unwatchSessionChanges(sessionId: string): void

  loadReviewPrefs(): Promise<void>
  setReviewLayout(layout: DiffLayout): void
  setReviewScope(scope: DiffScope): void
  setReviewMdView(mdView: MdView): void
  setReviewIgnore(ignore: DiffIgnore): void
  saveReviewRecapMode(mode: RecapMode): void

  claimReviewVcs(sessionId: string | null): void
  probeReviewVcs(sessionId: string): Promise<void>
  loadBranchChanges(sessionId: string, base: string, workingSig?: string, branch?: string): Promise<void>
  clearBranchChanges(): void

  reconcileReviewIncluded(paths: string[]): void
  setAllReviewIncluded(all: boolean): void
  toggleReviewInclude(path: string): void
  toggleReviewChange(path: string, index: number, total: number): void
  setReviewMessage(message: string): void
  snapshotCommitBaseline(sessionId: string): void
  updateNewSinceCommit(sessionId: string): void
  setReviewCommitOpen(open: boolean): void

  refreshReviewAfterMutation(sessionId: string): Promise<void>
  trackReviewFiles(sessionId: string, paths: string[]): Promise<void>
  ignoreReviewFiles(sessionId: string, paths: string[]): Promise<void>
  draftReviewCommit(sessionId: string): Promise<void>
  loadReviewBranches(sessionId: string): Promise<void>
  loadReviewParticipants(sessionId: string): Promise<void>
  draftReviewPr(sessionId: string, base?: string): Promise<{ title: string; body: string } | null>
  commitReview(sessionId: string, thenPush: boolean): Promise<{ openPush: boolean }>
  createReviewPr(sessionId: string, draft: PrDraft): Promise<void>
}

const freshReviewVcs = (): ReviewVcs => ({
  vcs: null,
  branchChanges: null,
  branchBase: null,
  included: new Set(),
  leftOutChanges: {},
  changeSigs: {},
  knownPaths: new Set(),
  commitBaseline: new Set(),
  newSinceCommitOpen: 0,
  commitOpen: false,
  session: null,
  message: '',
  draftBusy: false,
  commitBusy: false,
  prBusy: false,
  prDraftBusy: false,
  branches: null,
  participants: null,
  commitFlash: null,
  commitError: null,
  committedCount: null,
  lastCommitCount: null
})

function includedWorkingPaths(files: { path: string }[], included: Set<string>): string[] {
  return files.filter((f) => included.has(f.path)).map((f) => f.path)
}

async function fetchReviewPrefs(): Promise<ReviewPrefs | null> {
  try {
    const s = await api.getSettings()
    return {
      layout: s.reviewDiffLayout,
      scope: s.reviewDiffScope,
      mdView: s.reviewMdView,
      ignore: s.reviewDiffIgnore
    }
  } catch {
    return null
  }
}

function clearedReviewVcs(): Partial<ReviewVcs> {
  return {
    vcs: null,
    newSinceCommitOpen: 0,
    commitBaseline: new Set(),
    commitOpen: false,
    message: '',
    commitError: null,
    committedCount: null,
    lastCommitCount: null,
    branches: null,
    knownPaths: new Set(),
    leftOutChanges: {},
    changeSigs: {}
  }
}

export const createReviewVcsSlice: Slice<ReviewVcsSlice> = (set, get) => {
  const patch = (p: Partial<ReviewVcs>): void => set((s) => ({ reviewVcs: { ...s.reviewVcs, ...p } }))
  const workingFiles = (sid: string): { path: string }[] => get().changes[sid]?.files ?? []
  const settleCommit = (sid: string, count: number): void => {
    const cleared = workingFiles(sid).length === 0
    patch({ committedCount: cleared ? count : null, lastCommitCount: cleared ? count : null })
    if (cleared) return
    patch({ commitFlash: receiptLine(count, get().reviewVcs.vcs?.head) })
    window.setTimeout(() => patch({ commitFlash: null }), 4000)
  }
  const savePref = (p: Partial<ReviewPrefs>): void => {
    set((s) => ({ reviewPrefs: { ...s.reviewPrefs, ...p } }))
    void api.saveReviewViewPrefs(p)
  }

  return {
    reviewVcs: freshReviewVcs(),
    reviewPrefs: { layout: 'unified', scope: 'changes', mdView: 'code', ignore: 'none' },
    readerOpts: { wrap: false, syncScroll: true, collapse: true },
    toggleReaderOpt: (k) => set((s) => ({ readerOpts: { ...s.readerOpts, [k]: !s.readerOpts[k] } })),

    watchSessionChanges: (sid) => {
      void api.watchChanges(sid)
      void get().loadChanges(sid)
    },
    unwatchSessionChanges: (sid) => void api.unwatchChanges(sid),

    loadReviewPrefs: async (): Promise<void> => {
      const prefs = await fetchReviewPrefs()
      if (prefs) set({ reviewPrefs: prefs })
    },
    setReviewLayout: (layout) => savePref({ layout }),
    setReviewScope: (scope) => savePref({ scope }),
    setReviewMdView: (mdView) => savePref({ mdView }),
    setReviewIgnore: (ignore) => {
      set((s) => ({
        reviewPrefs: { ...s.reviewPrefs, ignore },
        reviewVcs: { ...s.reviewVcs, leftOutChanges: {}, changeSigs: {} }
      }))
      void api.saveReviewViewPrefs({ ignore }).then(() => {
        const id = get().activeId
        if (id) void get().loadChanges(id)
      })
    },
    saveReviewRecapMode: (mode) => void api.saveReviewViewPrefs({ recapMode: mode }),

    claimReviewVcs: (sid) => {
      if (get().reviewVcs.session !== sid) patch({ ...clearedReviewVcs(), session: sid })
    },

    probeReviewVcs: async (sid): Promise<void> => {
      try {
        const v = await api.probeVcsCapabilities(sid)
        if (get().activeId === sid) patch({ vcs: v })
      } catch {
      }
    },

    loadBranchChanges: async (sid, base, sig = '', branch): Promise<void> => {
      const scope = scopeKey(base, branch)
      const key = `${sid}\0${base}\0${branch ?? ''}`
      if (branchKey !== key || get().reviewVcs.branchBase !== scope) {
        branchKey = key
        landedBranch = null
        patch({ branchBase: scope, branchChanges: null })
      }
      if (branchLoad?.key === key) {
        if (branchLoad.sig !== sig) Object.assign(branchLoad, { sig, again: true })
        return
      }
      if (landedBranch === `${key}\0${sig}`) return
      const load = { key, sig, again: true }
      branchLoad = load
      const live = (): boolean => get().activeId === sid && branchKey === key && get().reviewVcs.branchBase === scope
      const compare = async (asked: string): Promise<void> => {
        try {
          const bc = await (branch ? api.getBranchTipChanges(sid, branch, base) : api.getBranchChanges(sid, base))
          if (!live()) return
          patch({ branchChanges: bc })
          landedBranch = `${key}\0${asked}`
        } catch {
        }
      }
      try {
        while (load.again && live()) {
          load.again = false
          await compare(load.sig)
        }
      } finally {
        if (branchLoad === load) branchLoad = null
      }
    },
    clearBranchChanges: () => {
      branchKey = null
      landedBranch = null
      patch({ branchChanges: null, branchBase: null })
    },

    reconcileReviewIncluded: (paths) =>
      set((s) => {
        const rv = s.reviewVcs
        const rec = reconcileIncluded(rv.knownPaths, rv.included, paths)
        const files = s.activeId ? (s.changes[s.activeId]?.files ?? []) : []
        const pruned = pruneChangeCuration(rv.leftOutChanges, rv.changeSigs, files)
        const committedCount = paths.length > 0 ? null : rv.committedCount
        return { reviewVcs: { ...rv, ...rec, ...pruned, committedCount } }
      }),
    setAllReviewIncluded: (all) =>
      set((s) => {
        const wf = s.activeId ? (s.changes[s.activeId]?.files ?? []) : []
        return {
          reviewVcs: {
            ...s.reviewVcs,
            included: all ? new Set(wf.map((f) => f.path)) : new Set(),
            leftOutChanges: {},
            changeSigs: {}
          }
        }
      }),
    toggleReviewInclude: (path) =>
      set((s) => {
        const next = new Set(s.reviewVcs.included)
        next.has(path) ? next.delete(path) : next.add(path)
        const leftOutChanges = { ...s.reviewVcs.leftOutChanges }
        const changeSigs = { ...s.reviewVcs.changeSigs }
        delete leftOutChanges[path]
        delete changeSigs[path]
        return { reviewVcs: { ...s.reviewVcs, included: next, leftOutChanges, changeSigs } }
      }),
    toggleReviewChange: (path, index, total) =>
      set((s) => {
        const { included, leftOutChanges, changeSigs } = s.reviewVcs
        const next = toggleChangeState({ included, leftOutChanges }, path, index, total)
        const file = s.activeId ? s.changes[s.activeId]?.files.find((f) => f.path === path) : undefined
        const sigs = { ...changeSigs }
        if (next.leftOutChanges[path] && file) sigs[path] = changeSig(file)
        else delete sigs[path]
        return { reviewVcs: { ...s.reviewVcs, ...next, changeSigs: sigs } }
      }),
    setReviewMessage: (message) => patch({ message }),

    snapshotCommitBaseline: (sid) =>
      patch({
        commitBaseline: new Set(workingFiles(sid).map((f) => f.path)),
        newSinceCommitOpen: 0,
        lastCommitCount: null
      }),
    updateNewSinceCommit: (sid) => {
      const base = get().reviewVcs.commitBaseline
      patch({ newSinceCommitOpen: workingFiles(sid).filter((f) => !base.has(f.path)).length })
    },
    setReviewCommitOpen: (open) => patch({ commitOpen: open }),

    refreshReviewAfterMutation: async (sid): Promise<void> => {
      await get().loadChanges(sid)
      await get().probeReviewVcs(sid)
    },

    trackReviewFiles: async (sid, paths): Promise<void> => {
      if (paths.length === 0) return
      const res = await api.trackFiles(sid, paths)
      if (res.kind === 'ok') await get().refreshReviewAfterMutation(sid)
      else if (res.kind === 'failed') patch({ commitError: `Couldn’t add to version control — ${res.message}` })
    },

    ignoreReviewFiles: async (sid, paths): Promise<void> => {
      if (paths.length === 0) return
      const res = await api.ignoreFiles(sid, paths)
      if (res.kind === 'ok') await get().refreshReviewAfterMutation(sid)
      else if (res.kind === 'failed') patch({ commitError: `Couldn’t add to .gitignore — ${res.message}` })
    },

    draftReviewCommit: async (sid): Promise<void> => {
      const paths = includedWorkingPaths(workingFiles(sid), get().reviewVcs.included)
      if (paths.length === 0) return
      patch({ draftBusy: true })
      vcsLog('draft.request', { files: paths.length })
      try {
        const res = await api.draftCommitMessage(sid, paths)
        if (res) patch({ message: res.message })
        else vcsLog.warn('draft.unavailable')
      } finally {
        patch({ draftBusy: false })
      }
    },

    loadReviewBranches: async (sid): Promise<void> => {
      try {
        const list = await api.listBranches(sid)
        if (get().activeId === sid) patch({ branches: list })
      } catch {
        if (get().activeId === sid) patch({ branches: [] })
      }
    },

    loadReviewParticipants: async (sid): Promise<void> => {
      try {
        const list = await api.listPrParticipants(sid)
        if (get().activeId === sid) patch({ participants: list })
      } catch {
        if (get().activeId === sid) patch({ participants: [] })
      }
    },

    draftReviewPr: async (sid, base): Promise<{ title: string; body: string } | null> => {
      patch({ prDraftBusy: true })
      vcsLog('pr.draft.request', { base: base ?? null })
      try {
        const res = await api.draftPr(sid, base)
        if (!res) vcsLog.warn('pr.draft.unavailable')
        return res ? { title: res.title, body: res.body } : null
      } finally {
        patch({ prDraftBusy: false })
      }
    },

    commitReview: async (sid, thenPush): Promise<{ openPush: boolean }> => {
      const files = get().changes[sid]?.files ?? []
      const paths = includedWorkingPaths(files, get().reviewVcs.included)
      const msg = get().reviewVcs.message.trim()
      if (paths.length === 0 || !msg) return { openPush: false }
      const { picks, partial } = changePicks(files, paths, get().reviewVcs.leftOutChanges, get().reviewPrefs.ignore)
      patch({ commitBusy: true, commitError: null })
      vcsLog('commit', { files: paths.length, msgLen: msg.length, thenPush, partial })
      try {
        const res = partial
          ? await api.commitPicks(sid, picks, msg)
          : await api.commitChanges(sid, paths, msg)
        if (res.kind === 'ok') {
          vcsLog('commit.result', { kind: res.kind, thenPush })
          patch({ message: '', leftOutChanges: {}, changeSigs: {} })
          await get().refreshReviewAfterMutation(sid)
          settleCommit(sid, paths.length)
          return { openPush: thenPush }
        }
        if (res.kind === 'failed') {
          vcsLog.error('commit.result', { kind: res.kind })
          patch({ commitError: `Commit failed — ${res.message}` })
        } else {
          vcsLog.warn('commit.result', { kind: res.kind })
        }
        return { openPush: false }
      } finally {
        patch({ commitBusy: false })
      }
    },

    createReviewPr: async (sid, draft): Promise<void> => {
      patch({ prBusy: true, commitError: null })
      vcsLog('pr.request', { draft: draft.draft })
      try {
        const res = await api.createPr(sid, draft)
        if (res.kind === 'ok') {
          vcsLog('pr.result', { kind: res.kind })
          patch({ commitFlash: 'PR opened ✓' })
          window.setTimeout(() => patch({ commitFlash: null }), 1600)
          void get().refreshReviewAfterMutation(sid)
        } else if (res.kind === 'failed') {
          vcsLog.error('pr.result', { kind: res.kind })
          patch({ commitError: `PR failed — ${res.message}` })
        } else {
          vcsLog.warn('pr.result', { kind: res.kind })
        }
      } finally {
        patch({ prBusy: false })
      }
    }
  }
}
