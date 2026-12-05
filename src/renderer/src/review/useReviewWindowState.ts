// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useLocalHistory } from './history/useLocalHistory'
import type { HistoryVM } from './history/historyModel'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { BranchChanges, BranchInfo, FileChange, PrDraft, PrParticipant, ReviewChanges } from '@shared/protocol'
import { type ReviewScope } from '../components/changes/ScopeChip'
import type { ReviewVM } from '../components/review/reviewVm'
import {
  changePicks,
  changeSig,
  commitReceipt,
  computeBuildNote,
  pruneChangeCuration,
  receiptLine,
  reconcileIncluded,
  reviewEmptyLine,
  toggleChangeState
} from '../components/review/reviewLogic'
import { reconcileSummary } from '../components/changes/reconcileSummary'
import { useKeyRouter } from '../shortcuts/useKeyRouter'
import { REVIEW_BINDINGS, reviewEscape } from '../shortcuts/window-bindings'
import { trace } from '../components/lib/trace'
import { usePushFlow } from '../components/changes/push/usePushFlow'

const log = trace('review')
const vcsLog = trace('vcs')

export function useReviewWindowState(): ReviewVM {
  const [payload, setPayload] = useState<ReviewChanges | null>(null)
  const [selectedPath, setSelectedPath] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [layout, setLayout] = useState<ReviewVM['layout']>('unified')
  const [scope, setScope] = useState<ReviewVM['scope']>('changes')
  const [mdView, setMdView] = useState<ReviewVM['mdView']>('code')
  const [ignore, setIgnore] = useState<ReviewVM['ignore']>('none')
  const [readerOpts, setReaderOpts] = useState<ReviewVM['readerOpts']>({ wrap: false, syncScroll: true, collapse: true })
  const toggleReaderOpt = (k: keyof ReviewVM['readerOpts']): void =>
    setReaderOpts((o) => ({ ...o, [k]: !o[k] }))
  const [pushOpen, setPushOpen] = useState(false)
  const [included, setIncluded] = useState<Set<string>>(new Set())
  const [knownPaths, setKnownPaths] = useState<Set<string>>(new Set())
  const [leftOutChanges, setLeftOutChanges] = useState<Record<string, number[]>>({})
  const [changeSigs, setChangeSigs] = useState<Record<string, string>>({})
  const [receiptCount, setReceiptCount] = useState<number | null>(null)
  const curationRef = useRef({ leftOutChanges, changeSigs, included, knownPaths })
  curationRef.current = { leftOutChanges, changeSigs, included, knownPaths }
  const [dockOpen, setDockOpen] = useState(false)
  const [message, setMessage] = useState('')
  const [draftBusy, setDraftBusy] = useState(false)
  const [commitBusy, setCommitBusy] = useState(false)
  const [prBusy, setPrBusy] = useState(false)
  const [prDraftBusy, setPrDraftBusy] = useState(false)
  const [branches, setBranches] = useState<BranchInfo[] | null>(null)
  const [participants, setParticipants] = useState<PrParticipant[] | null>(null)
  const [commitFlash, setCommitFlash] = useState<string | null>(null)
  const [commitError, setCommitError] = useState<string | null>(null)
  const [committedCount, setCommittedCount] = useState<number | null>(null)
  const [lastCommitCount, setLastCommitCount] = useState<number | null>(null)
  const [tmOn, setTmOn] = useState(false)
  const [revScope, setRevScope] = useState<ReviewScope>({ kind: 'working' })
  const [branchChanges, setBranchChanges] = useState<BranchChanges | null>(null)
  const [commitBaseline, setCommitBaseline] = useState<Set<string>>(new Set())
  const [newSinceCommitOpen, setNewSinceCommitOpen] = useState(0)

  const sessionId = payload?.sessionId ?? null
  const summary = payload?.summary ?? null
  const vcs = payload?.vcs ?? null
  const turnRunning = payload?.turnRunning ?? false
  const worktree = payload?.worktree ?? null
  const push = usePushFlow(sessionId, () => {})

  useEffect(() => {
    const off = window.api.onReviewChanges((p) => {
      log('changes.push', { sessionId: p.sessionId, files: p.summary.files.length, git: p.vcs?.git ?? false })
      setPayload((prev) => ({
        ...p,
        summary:
          prev && prev.sessionId === p.sessionId ? reconcileSummary(prev.summary, p.summary) : p.summary
      }))
      setCommitError(null)
      if (p.summary.files.length > 0) setCommittedCount(null)
    })
    log('window.ready')
    window.api.reviewWindowReady()
    return off
  }, [])

  useEffect(() => {
    window.api
      .getSettings()
      .then((s) => {
        setLayout(s.reviewDiffLayout)
        setScope(s.reviewDiffScope)
        setMdView(s.reviewMdView)
        setIgnore(s.reviewDiffIgnore)
      })
      .catch(() => {
      })
  }, [])

  const setLayoutPersist = (l: ReviewVM['layout']): void => {
    log('layout.toggle', { layout: l })
    setLayout(l)
    void window.api.saveReviewViewPrefs({ layout: l })
  }
  const setScopePersist = (s: ReviewVM['scope']): void => {
    log('scope.toggle', { scope: s })
    setScope(s)
    void window.api.saveReviewViewPrefs({ scope: s })
  }
  const setMdViewPersist = (v: ReviewVM['mdView']): void => {
    log('md.toggle', { mdView: v })
    setMdView(v)
    void window.api.saveReviewViewPrefs({ mdView: v })
  }
  const setIgnorePersist = (i: ReviewVM['ignore']): void => {
    log('ignore.toggle', { ignore: i })
    setIgnore(i)
    setLeftOutChanges({})
    setChangeSigs({})
    void window.api.saveReviewViewPrefs({ ignore: i })
  }
  const saveRecapMode = (mode: Parameters<ReviewVM['saveRecapMode']>[0]): void =>
    void window.api.saveReviewViewPrefs({ recapMode: mode })

  useEffect(() => {
    setRevScope({ kind: 'working' })
    setSelectedPath(null)
    setDockOpen(false)
    setTmOn(false)
    setBranches(null)
    setKnownPaths(new Set())
    setIncluded(new Set())
    setCommittedCount(null)
  }, [sessionId])

  useEffect(() => {
    if (revScope.kind !== 'branch' || !sessionId) {
      setBranchChanges(null)
      return
    }
    let cancelled = false
    const base = revScope.base
    window.api
      .getBranchChanges(sessionId, base)
      .then((bc) => {
        if (!cancelled) setBranchChanges(bc)
      })
      .catch(() => {
      })
    return () => {
      cancelled = true
    }
  }, [revScope, sessionId, payload])

  const clearErrors = (): void => {
    setCommitError(null)
    push.dismiss()
  }
  const askPush = (): void => {
    const say = (text: string): void => {
      setNotice(text)
      setTimeout(() => setNotice((n) => (n === text ? null : n)), 2000)
    }
    if (!vcs?.remote || vcs.unpushed.length === 0) return say('Nothing to push')
    if (tmOn || ((summary?.files.length ?? 0) === 0 && committedCount == null)) return say('Push from the Changes panel')
    vcsLog('push.ask', { unpushed: vcs.unpushed.length })
    if (revScope.kind === 'branch') setRevScope({ kind: 'working' })
    if (!dockOpen) openDock(true)
    setPushOpen(true)
  }
  useKeyRouter(REVIEW_BINDINGS, { commitError, pushFailure: push.failure, clearErrors, askPush }, reviewEscape)

  const title = payload?.projectName ? `Review changes — ${payload.projectName}` : 'Review changes'
  useEffect(() => {
    document.title = title
  }, [title])

  const branchScoped = revScope.kind === 'branch'
  const activeSummary = branchScoped ? (branchChanges?.summary ?? null) : summary
  const files = activeSummary?.files ?? []
  const workingFiles = summary?.files ?? []
  const selected: FileChange | undefined = files.find((f) => f.path === selectedPath) ?? files[0]
  useEffect(() => {
    if (selected && selected.path !== selectedPath) {
      if (selectedPath != null) setNotice(`Changes updated — now showing ${selected.fileName}`)
      setSelectedPath(selected.path)
    }
  }, [selected, selectedPath])

  useEffect(() => {
    const files = summary?.files ?? []
    const { leftOutChanges: lo, changeSigs: sigs, included: inc, knownPaths: known } = curationRef.current
    const rec = reconcileIncluded(known, inc, files.map((f) => f.path))
    setKnownPaths(rec.knownPaths)
    setIncluded(rec.included)
    const pruned = pruneChangeCuration(lo, sigs, files)
    setLeftOutChanges(pruned.leftOutChanges)
    setChangeSigs(pruned.changeSigs)
  }, [summary])

  useEffect(() => {
    if (!dockOpen) return
    setNewSinceCommitOpen(workingFiles.filter((f) => !commitBaseline.has(f.path)).length)
  }, [summary, dockOpen, commitBaseline])

  const selectedPaths = workingFiles.filter((f) => included.has(f.path)).map((f) => f.path)
  const buildNote = useMemo(() => computeBuildNote(workingFiles, included), [workingFiles, included])

  const setAllIncluded = (all: boolean): void => {
    setIncluded(all ? new Set(workingFiles.map((f) => f.path)) : new Set())
    setLeftOutChanges({})
    setChangeSigs({})
  }
  const toggleInclude = (path: string): void => {
    setIncluded((prev) => {
      const next = new Set(prev)
      next.has(path) ? next.delete(path) : next.add(path)
      return next
    })
    const drop = <T,>(m: Record<string, T>): Record<string, T> => {
      if (m[path] === undefined) return m
      const next = { ...m }
      delete next[path]
      return next
    }
    setLeftOutChanges(drop)
    setChangeSigs(drop)
  }
  const toggleChange = (path: string, index: number, total: number): void => {
    const next = toggleChangeState({ included, leftOutChanges }, path, index, total)
    setIncluded(next.included)
    setLeftOutChanges(next.leftOutChanges)
    const file = workingFiles.find((f) => f.path === path)
    setChangeSigs((prev) => {
      const sigs = { ...prev }
      if (next.leftOutChanges[path] && file) sigs[path] = changeSig(file)
      else delete sigs[path]
      return sigs
    })
  }
  const trackFiles = async (paths: string[]): Promise<void> => {
    if (!sessionId || paths.length === 0) return
    vcsLog('track', { files: paths.length })
    const res = await window.api.trackFiles(sessionId, paths)
    if (res.kind === 'failed') setCommitError(`Couldn’t add to version control — ${res.message}`)
  }
  const openDock = (open: boolean): void => {
    if (open) {
      setCommitBaseline(new Set(workingFiles.map((f) => f.path)))
      setNewSinceCommitOpen(0)
      setLastCommitCount(null)
    }
    setDockOpen(open)
  }
  const refreshCommitDock = (): void => {
    setCommitBaseline(new Set(workingFiles.map((f) => f.path)))
    setNewSinceCommitOpen(0)
    setLastCommitCount(null)
  }

  const onDraft = async (): Promise<void> => {
    if (!sessionId || selectedPaths.length === 0) return
    setDraftBusy(true)
    vcsLog('draft.request', { files: selectedPaths.length })
    try {
      const res = await window.api.draftCommitMessage(sessionId, selectedPaths)
      if (res) setMessage(res.message)
      else vcsLog.warn('draft.unavailable')
    } finally {
      setDraftBusy(false)
    }
  }

  const onCommit = async (thenPush: boolean): Promise<void> => {
    if (!sessionId || selectedPaths.length === 0 || !message.trim()) return
    const { picks, partial } = changePicks(workingFiles, selectedPaths, leftOutChanges, ignore)
    setCommitBusy(true)
    setCommitError(null)
    vcsLog('commit', { files: selectedPaths.length, msgLen: message.trim().length, thenPush, partial })
    try {
      const res = partial
        ? await window.api.commitPicks(sessionId, picks, message.trim())
        : await window.api.commitChanges(sessionId, selectedPaths, message.trim())
      if (res.kind === 'ok') {
        vcsLog('commit.result', { kind: res.kind, thenPush })
        setMessage('')
        setLeftOutChanges({})
        setChangeSigs({})
        setReceiptCount(selectedPaths.length)
        window.setTimeout(() => setReceiptCount(null), 4000)
        setCommittedCount(selectedPaths.length)
        setLastCommitCount(selectedPaths.length)
        if (thenPush) setPushOpen(true)
      } else if (res.kind === 'failed') {
        vcsLog.error('commit.result', { kind: res.kind })
        setCommitError(`Commit failed — ${res.message}`)
      } else {
        vcsLog.warn('commit.result', { kind: res.kind })
      }
    } finally {
      setCommitBusy(false)
    }
  }

  const loadBranches = (): void => {
    if (!sessionId) return
    window.api
      .listBranches(sessionId)
      .then(setBranches)
      .catch(() => setBranches([]))
  }

  const loadParticipants = (): void => {
    if (!sessionId) return
    window.api
      .listPrParticipants(sessionId)
      .then(setParticipants)
      .catch(() => setParticipants([]))
  }

  const generatePr = async (base?: string): Promise<{ title: string; body: string } | null> => {
    if (!sessionId) return null
    setPrDraftBusy(true)
    vcsLog('pr.draft.request', { base: base ?? null })
    try {
      const res = await window.api.draftPr(sessionId, base)
      if (!res) vcsLog.warn('pr.draft.unavailable')
      return res ? { title: res.title, body: res.body } : null
    } finally {
      setPrDraftBusy(false)
    }
  }

  const doCreatePr = async (draft: PrDraft): Promise<void> => {
    if (!sessionId) return
    setPrBusy(true)
    setCommitError(null)
    vcsLog('pr.request', { draft: draft.draft })
    try {
      const res = await window.api.createPr(sessionId, draft)
      if (res.kind === 'ok') {
        vcsLog('pr.result', { kind: res.kind })
        setCommitFlash('PR opened ✓')
        window.setTimeout(() => setCommitFlash(null), 1600)
      } else if (res.kind === 'failed') {
        vcsLog.error('pr.result', { kind: res.kind })
        setCommitError(`PR failed — ${res.message}`)
      } else {
        vcsLog.warn('pr.result', { kind: res.kind })
      }
    } finally {
      setPrBusy(false)
    }
  }

  const emptyLine = reviewEmptyLine({
    branchScoped,
    workingSummary: summary,
    fileCount: files.length,
    branchChanges,
    base: branchScoped ? revScope.base : ''
  })

  const local = useLocalHistory(sessionId)
  const history: HistoryVM = {
    ...local,
    show: (commit, file) => {
      setTmOn(false)
      local.show(commit, file)
    }
  }
  return {
    history,
    activeId: sessionId,
    worktree,
    changes: summary ?? undefined,
    turnRunning,
    layout,
    scope,
    mdView,
    ignore,
    readerOpts,
    toggleReaderOpt,
    vcs,
    pushOpen,
    push,
    included,
    leftOutChanges,
    dockOpen,
    newSinceCommitOpen,
    message,
    draftBusy,
    commitBusy,
    prBusy,
    prDraftBusy,
    branches,
    participants,
    commitFlash: receiptOr(receiptCount, vcs?.head, commitFlash, workingFiles.length > 0),
    commitError,
    committed: commitReceipt(committedCount, vcs, files.length === 0 && !branchScoped),
    lastCommit: commitReceipt(lastCommitCount, vcs, workingFiles.length === 0),
    revScope,
    branchChanges,
    tmOn,
    branchScoped,
    activeSummary,
    files,
    workingFiles,
    selected,
    selectedPaths,
    buildNote,
    emptyLine,
    notice,
    showBack: false,
    canPopOut: false,
    setLayoutPersist,
    setScopePersist,
    setMdViewPersist,
    setIgnorePersist,
    setRevScope,
    setPushOpen,
    setMessage,
    openReviewWindow: () => {},
    setAllIncluded,
    toggleInclude,
    toggleChange,
    trackFiles,
    openDock,
    refreshCommitDock,
    onDraft,
    onCommit,
    doCreatePr,
    loadBranches,
    loadParticipants,
    generatePr,
    back: () => window.close(),
    toggleTm: () => {
      local.leave()
      setTmOn((o) => {
        log('tm.toggle', { on: !o })
        return !o
      })
    },
    selectFile: (f: FileChange) => {
      log('file.select', { path: f.path, changeType: f.changeType })
      setSelectedPath(f.path)
    },
    saveRecapMode
  }
}

const receiptOr = (count: number | null, head: string | null | undefined, flash: string | null, left: boolean): string | null =>
  count != null && left ? receiptLine(count, head) : flash
