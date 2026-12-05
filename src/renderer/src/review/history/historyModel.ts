// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ChangesApi, ChangesSummary, GitCommit } from '@shared/protocol'
import { trace } from '../../components/lib/trace'

const log = trace('review')
const SEEK_PAGES = 20
let gens = 0

export interface GitHistory {
  gen: number
  sessionId: string
  commits: GitCommit[]
  more: boolean
  loading: boolean
  loaded: boolean
  shown: GitCommit | null
  file: string | null
  diffs: Record<string, ChangesSummary>
}

export interface HistoryVM {
  state: GitHistory | null
  list(): void
  more(): void
  show(commit: GitCommit, file?: string | null): void
  step(dir: 1 | -1): void
  leave(): void
  openFile(path: string): void
}

export interface HistoryCell {
  get(): GitHistory | null
  set(h: GitHistory | null): void
}

export type HistoryGit = Pick<ChangesApi, 'gitLog' | 'gitCommitChanges'>

export interface HistoryPorts {
  cell: HistoryCell
  git: HistoryGit
}

export const shownDiff = (h: GitHistory | null): ChangesSummary | undefined => (h?.shown ? h.diffs[h.shown.hash] : undefined)

export function stepsOf(h: GitHistory): { newer: boolean; older: boolean } {
  const i = h.shown ? h.commits.findIndex((c) => c.hash === h.shown!.hash) : -1
  return { newer: i > 0, older: i >= 0 && h.shown!.parent != null }
}

const fresh = (sessionId: string): GitHistory => ({
  gen: ++gens,
  sessionId,
  commits: [],
  more: false,
  loading: false,
  loaded: false,
  shown: null,
  file: null,
  diffs: {}
})

function current(cell: HistoryCell, sessionId: string): GitHistory {
  const h = cell.get()
  if (h?.sessionId === sessionId) return h
  const next = fresh(sessionId)
  cell.set(next)
  return next
}

export function loadMore({ cell, git }: HistoryPorts): Promise<void> {
  const h = cell.get()
  if (!h || h.loading || (h.loaded && !h.more)) return Promise.resolve()
  cell.set({ ...h, loading: true })
  return git
    .gitLog(h.sessionId, h.commits.length)
    .then((page) => {
      const cur = cell.get()
      if (cur?.gen !== h.gen) return
      const known = new Set(cur.commits.map((c) => c.hash))
      const added = page.commits.filter((c) => !known.has(c.hash))
      cell.set({ ...cur, commits: [...cur.commits, ...added], more: page.more && added.length > 0, loading: false, loaded: true })
      log('history.page', { n: page.commits.length, more: page.more })
    })
    .catch(() => {
      const cur = cell.get()
      if (cur?.gen === h.gen) cell.set({ ...cur, loading: false, loaded: true, more: false })
    })
}

export function listHistory(ports: HistoryPorts, sessionId: string): void {
  const h = ports.cell.get()
  if (h?.sessionId === sessionId && (h.shown || h.loading)) return
  ports.cell.set(fresh(sessionId))
  void loadMore(ports)
}

async function seek(ports: HistoryPorts, hash: string): Promise<void> {
  for (let i = 0; i < SEEK_PAGES; i++) {
    const h = ports.cell.get()
    if (!h || h.shown?.hash !== hash || h.commits.some((c) => c.hash === hash) || (h.loaded && !h.more)) return
    await loadMore(ports)
  }
}

function loadDiff({ cell, git }: HistoryPorts, h: GitHistory, hash: string): void {
  if (h.diffs[hash]) return
  git
    .gitCommitChanges(h.sessionId, hash)
    .then((d) => {
      const cur = cell.get()
      if (cur?.gen === h.gen) cell.set({ ...cur, diffs: { ...cur.diffs, [hash]: d } })
    })
    .catch(() => {})
}

export function showCommit(ports: HistoryPorts, sessionId: string, commit: GitCommit, file: string | null = null): void {
  const h = current(ports.cell, sessionId)
  log('history.show', { file: !!file })
  ports.cell.set({ ...h, shown: commit, file })
  loadDiff(ports, h, commit.hash)
  if (!h.loaded && !h.loading) void loadMore(ports).then(() => seek(ports, commit.hash))
  else void seek(ports, commit.hash)
}

export function stepCommit(ports: HistoryPorts, dir: 1 | -1): void {
  const h = ports.cell.get()
  if (!h?.shown) return
  const i = h.commits.findIndex((c) => c.hash === h.shown!.hash)
  if (i < 0) return
  const next = h.commits[i + dir]
  if (next) return showCommit(ports, h.sessionId, next)
  if (dir === 1 && h.more) void loadMore(ports).then(() => stepCommit(ports, 1))
}

export function leaveHistory({ cell }: HistoryPorts): void {
  const h = cell.get()
  if (h?.shown) cell.set({ ...h, shown: null, file: null })
}

export function showFile({ cell }: HistoryPorts, path: string): void {
  const h = cell.get()
  if (h?.shown) cell.set({ ...h, file: path })
}
