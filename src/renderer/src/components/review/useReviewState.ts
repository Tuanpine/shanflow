// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useStoreHistory } from './useHistoryVm'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { FileChange } from '@shared/protocol'
import { useStore } from '../../store'
import { useCompareScope } from '../changes/useCompareScope'
import { openAtRef } from '../lib/openFile'
import { commitReceipt, offBranch, reviewEmptyLine } from './reviewLogic'
import { usePendingReviewIntents } from './usePendingReviewIntents'
import type { ReviewVM } from './reviewVm'
import { trace } from '../lib/trace'
import { reviewEscKey } from './reviewEsc'
import { usePickedFindings } from './findings/useFindingsForReader'
import { useCommitDock } from './useCommitDock'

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
  const closeReview = useStore((s) => s.closeReview)
  const openReviewWindow = useStore((s) => s.openReviewWindow)

  const commit = useCommitDock(activeId)
  const rv = useStore((s) => s.reviewVcs)
  const prefs = useStore((s) => s.reviewPrefs)
  const readerOpts = useStore((s) => s.readerOpts)
  const toggleReaderOpt = useStore((s) => s.toggleReaderOpt)
  const setLayoutPersist = useStore((s) => s.setReviewLayout)
  const setScopePersist = useStore((s) => s.setReviewScope)
  const setMdViewPersist = useStore((s) => s.setReviewMdView)
  const setIgnorePersist = useStore((s) => s.setReviewIgnore)
  const setAllIncluded = useStore((s) => s.setAllReviewIncluded)
  const toggleInclude = useStore((s) => s.toggleReviewInclude)
  const toggleChange = useStore((s) => s.toggleReviewChange)
  const saveRecapMode = useStore((s) => s.saveReviewRecapMode)

  const [selectedPath, setSelectedPath] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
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

  useEffect(() => setSelectedPath(null), [activeId])

  const { startAt, openOnFile, clearStartAt } = useStartAt(setSelectedPath)
  usePendingReviewIntents(openOnFile)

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
    ...commit,
    history,
    activeId,
    worktree,
    changes,
    layout: prefs.layout,
    scope: prefs.scope,
    mdView: prefs.mdView,
    ignore: prefs.ignore,
    readerOpts,
    toggleReaderOpt,
    committed: commitReceipt(rv.committedCount, rv.vcs, files.length === 0 && !branchScoped),
    revScope,
    branchChanges,
    tmOn,
    branchScoped,
    readOnly: away != null,
    activeSummary,
    files,
    selected,
    startAt,
    findings,
    unlisted,
    emptyLine,
    notice,
    showBack: true,
    canPopOut: true,
    setLayoutPersist,
    setScopePersist,
    setMdViewPersist,
    setIgnorePersist,
    setRevScope,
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
    back,
    toggleTm,
    selectFile,
    saveRecapMode
  }
}
