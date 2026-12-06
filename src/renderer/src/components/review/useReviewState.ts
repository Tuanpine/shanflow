// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useStoreHistory } from './useHistoryVm'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { FileChange, PrDraft } from '@shared/protocol'
import { useStore } from '../../store'
import { sessionStatus } from '../../store/session-status'
import { useCompareScope } from '../changes/useCompareScope'
import { openAtRef } from '../lib/openFile'
import { commitReceipt, computeBuildNote, offBranch, reviewEmptyLine } from './reviewLogic'
import { usePendingReviewIntents } from './usePendingReviewIntents'
import type { ReviewVM } from './reviewVm'
import { trace } from '../lib/trace'
import { reviewEscKey } from './reviewEsc'
import { usePushFlow } from '../changes/push/usePushFlow'
import { usePickedFindings } from './findings/useFindingsForReader'

const log = trace('review')

function useStartAt(setSelectedPath: (p: string) => void): {
  startAt: { path: string; change: number } | null
  openOnFile: (path: string, change?: number) => void
  clearStartAt: () => void
} {
  const [startAt, setStartAt] = useState<{ path: string; change: number } | null>(null)
  const openOnFile = useCallback(
    (path: string, change?: number) => {
      setSelectedPath(path)
      setStartAt(change != null ? { path, change } : null)
    },
    [setSelectedPath]
  )
  return { startAt, openOnFile, clearStartAt: () => setStartAt(null) }
}

export function useReviewState(): ReviewVM {
  const activeId = useStore((s) => s.activeId)
  const worktree = useStore((s) => s.sessions.find((x) => x.id === activeId)?.worktree ?? null)
  const changes = useStore((s) => (activeId ? s.changes[activeId] : undefined))
  const status = useStore((s) => (activeId ? sessionStatus(s, activeId) : undefined))
  const closeReview = useStore((s) => s.closeReview)
  const openReviewWindow = useStore((s) => s.openReviewWindow)
  const turnRunning = status === 'running'

  const rv = useStore((s) => s.reviewVcs)
  const prefs = useStore((s) => s.reviewPrefs)
  const readerOpts = useStore((s) => s.readerOpts)
  const toggleReaderOpt = useStore((s) => s.toggleReaderOpt)
  const setLayoutPersist = useStore((s) => s.setReviewLayout)
  const setScopePersist = useStore((s) => s.setReviewScope)
  const setMdViewPersist = useStore((s) => s.setReviewMdView)
  const setIgnorePersist = useStore((s) => s.setReviewIgnore)
  const setMessage = useStore((s) => s.setReviewMessage)
  const setAllIncluded = useStore((s) => s.setAllReviewIncluded)
  const toggleInclude = useStore((s) => s.toggleReviewInclude)
  const toggleChange = useStore((s) => s.toggleReviewChange)
  const saveRecapMode = useStore((s) => s.saveReviewRecapMode)

  const [selectedPath, setSelectedPath] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [pushOpen, setPushOpen] = useState(false)
  const dockOpen = rv.commitOpen
  const setDockOpen = useCallback(
    (open: boolean) => useStore.getState().setReviewCommitOpen(open),
    []
  )
  const { revScope, setRevScope, branchChanges } = useCompareScope(activeId)
  const tmOn = useStore((s) => s.tmOn)

  useEffect(() => {
    void useStore.getState().loadReviewPrefs()
  }, [])

  useEffect(() => {
    if (!activeId) return
    useStore.getState().watchSessionChanges(activeId)
    return () => useStore.getState().unwatchSessionChanges(activeId)
  }, [activeId])

  useEffect(() => {
    useStore.getState().resetReviewVcs()
    setSelectedPath(null)
    setDockOpen(false)
  }, [activeId])

  const { startAt, openOnFile, clearStartAt } = useStartAt(setSelectedPath)
  usePendingReviewIntents(activeId, { setDockOpen, openOnFile })

  useEffect(() => {
    if (!activeId || status === 'running') return
    void useStore.getState().probeReviewVcs(activeId)
  }, [activeId, status])

  const selRef = useRef<string | null>(null)
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => reviewEscKey(e, selRef.current)
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  const branchScoped = revScope.kind === 'branch'
  const away = offBranch(revScope)
  const activeSummary = branchScoped ? (branchChanges?.summary ?? null) : (changes ?? null)
  const files = activeSummary?.files ?? []
  const workingFiles = changes?.files ?? []
  const selected: FileChange | undefined = files.find((f) => f.path === selectedPath) ?? files[0]
  selRef.current = selected?.path ?? null
  const { findings, walked, unlisted } = usePickedFindings(activeId, {
    listed: activeSummary?.files,
    picked: selectedPath,
    shown: selected?.path,
    ownHead: false
  })
  useEffect(() => {
    if (selected && selectedPath != null && selected.path !== selectedPath && selectedPath !== walked) {
      setNotice(`Changes updated — now showing ${selected.fileName}`)
      setSelectedPath(selected.path)
    }
  }, [selected, selectedPath, walked])

  useEffect(() => {
    useStore.getState().reconcileReviewIncluded((changes?.files ?? []).map((f) => f.path))
  }, [changes])

  const selectedPaths = workingFiles.filter((f) => rv.included.has(f.path)).map((f) => f.path)
  const buildNote = useMemo(() => computeBuildNote(workingFiles, rv.included), [workingFiles, rv.included])

  const openDock = (open: boolean): void => {
    if (open && activeId) useStore.getState().snapshotCommitBaseline(activeId)
    setDockOpen(open)
  }
  const refreshCommitDock = (): void => {
    if (activeId) useStore.getState().snapshotCommitBaseline(activeId)
  }
  useEffect(() => {
    if (!dockOpen || !activeId) return
    useStore.getState().updateNewSinceCommit(activeId)
  }, [changes, dockOpen])

  const push = usePushFlow(activeId, () => {
    if (activeId) void useStore.getState().refreshReviewAfterMutation(activeId)
  })
  const onDraft = (): void => {
    if (activeId) void useStore.getState().draftReviewCommit(activeId)
  }
  const onCommit = async (thenPush: boolean): Promise<void> => {
    if (!activeId) return
    const { openPush } = await useStore.getState().commitReview(activeId, thenPush)
    if (openPush) setPushOpen(true)
  }
  const doCreatePr = (draft: PrDraft): void => {
    if (activeId) void useStore.getState().createReviewPr(activeId, draft)
  }
  const loadBranches = (): void => {
    if (activeId) void useStore.getState().loadReviewBranches(activeId)
  }
  const loadParticipants = (): void => {
    if (activeId) void useStore.getState().loadReviewParticipants(activeId)
  }
  const generatePr = (base?: string): Promise<{ title: string; body: string } | null> =>
    activeId ? useStore.getState().draftReviewPr(activeId, base) : Promise.resolve(null)

  const emptyLine = reviewEmptyLine({
    branchScoped,
    workingSummary: changes ?? null,
    fileCount: files.length,
    branchChanges,
    base: branchScoped ? revScope.base : '',
    branch: away
  })

  const back = (): void => {
    log('review.back', { via: 'button' })
    closeReview()
  }
  const toggleTm = (): void => {
    const s = useStore.getState()
    log('tm.toggle', { on: !s.tmOn })
    if (s.tmOn) s.leaveTm()
    else s.enterTm()
  }
  const selectFile = (f: FileChange): void => {
    log('file.select', { path: f.path, changeType: f.changeType })
    setSelectedPath(f.path)
    clearStartAt()
  }

  const history = useStoreHistory(activeId)
  return {
    history,
    activeId,
    worktree,
    changes,
    turnRunning,
    layout: prefs.layout,
    scope: prefs.scope,
    mdView: prefs.mdView,
    ignore: prefs.ignore,
    readerOpts,
    toggleReaderOpt,
    vcs: rv.vcs,
    pushOpen,
    push,
    included: rv.included,
    leftOutChanges: rv.leftOutChanges,
    dockOpen,
    newSinceCommitOpen: rv.newSinceCommitOpen,
    message: rv.message,
    draftBusy: rv.draftBusy,
    commitBusy: rv.commitBusy,
    prBusy: rv.prBusy,
    prDraftBusy: rv.prDraftBusy,
    branches: rv.branches,
    participants: rv.participants,
    commitFlash: rv.commitFlash,
    commitError: rv.commitError,
    committed: commitReceipt(rv.committedCount, rv.vcs, files.length === 0 && !branchScoped),
    lastCommit: commitReceipt(rv.lastCommitCount, rv.vcs, workingFiles.length === 0),
    revScope,
    branchChanges,
    tmOn,
    branchScoped,
    readOnly: away != null,
    activeSummary,
    files,
    workingFiles,
    selected,
    startAt,
    findings,
    unlisted,
    selectedPaths,
    buildNote,
    emptyLine,
    notice,
    showBack: true,
    canPopOut: true,
    setLayoutPersist,
    setScopePersist,
    setMdViewPersist,
    setIgnorePersist,
    setRevScope,
    setPushOpen,
    setMessage,
    openReviewWindow,
    setAllIncluded,
    toggleInclude,
    toggleChange,
    openFile: (path, line) => {
      if (away && activeId) void openAtRef({ sessionId: activeId, ref: away, path, line })
      else useStore.getState().browseFile(path, line)
    },
    trackFiles: (paths) => {
      if (activeId) void useStore.getState().trackReviewFiles(activeId, paths)
    },
    openDock,
    refreshCommitDock,
    onDraft,
    onCommit,
    doCreatePr,
    loadBranches,
    loadParticipants,
    generatePr,
    back,
    toggleTm,
    selectFile,
    saveRecapMode
  }
}
