// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ProjectId } from '@shared/protocol'
import type { Slice } from './kit'
import { trace } from '../../components/lib/trace'
import { filesGiveWay } from './files-place'

const log = trace('store')

const RECENT_CAP = 25

export type RecentFileSource = 'edited' | 'viewed'
export interface RecentFile {
  path: string
  source: RecentFileSource
  at: number
}

function recentKey(projectId: string): string {
  return `recentFiles.${projectId}`
}
function readRecent(projectId: string): RecentFile[] {
  try {
    const raw = JSON.parse(localStorage.getItem(recentKey(projectId)) ?? '[]')
    return Array.isArray(raw) ? (raw as RecentFile[]) : []
  } catch {
    return []
  }
}
function toProjectRelative(projectPath: string | undefined, p: string): string {
  if (!projectPath) return p
  const root = projectPath.replace(/\/+$/, '')
  if (p === root) return p
  return p.startsWith(`${root}/`) ? p.slice(root.length + 1) : p
}

export interface FilesSlice {
  filesProjectId: ProjectId | null
  filesPath: string | null
  recentFiles: Record<string, RecentFile[]>

  openFiles(projectId?: ProjectId, path?: string): void
  selectFilesPath(path: string): void
  closeFiles(): void

  noteRecentFile(projectId: ProjectId, path: string, source: RecentFileSource): void
  hydrateRecentFiles(projectId: ProjectId): void
}

export const createFilesSlice: Slice<FilesSlice> = (set, get) => ({
  filesProjectId: null,
  filesPath: null,
  recentFiles: {},

  openFiles(projectId, path) {
    const s = get()
    const pid =
      projectId ??
      s.selectedProjectId ??
      s.sessions.find((x) => x.id === s.activeId)?.projectId ??
      s.projects[0]?.id ??
      null
    log('openFiles', { pid, path: path ?? null })
    set({
      view: 'files',
      filesProjectId: pid,
      filesPath: path ?? null,
      selectedProjectId: pid ?? s.selectedProjectId,
      ...(s.glance ? { glance: null } : {}),
      ...filesGiveWay(s)
    })
  },

  selectFilesPath(path) {
    log('selectFilesPath', { path })
    set({ filesPath: path })
  },

  closeFiles() {
    set({ view: get().activeId ? 'session' : 'new' })
  },

  noteRecentFile(projectId, path, source) {
    const projectPath = get().projects.find((p) => p.id === projectId)?.path
    const rel = toProjectRelative(projectPath, path)
    if (!rel) return
    set((s) => {
      const cur = s.recentFiles[projectId] ?? readRecent(projectId)
      const next = [{ path: rel, source, at: Date.now() }, ...cur.filter((r) => r.path !== rel)].slice(0, RECENT_CAP)
      localStorage.setItem(recentKey(projectId), JSON.stringify(next))
      return { recentFiles: { ...s.recentFiles, [projectId]: next } }
    })
  },

  hydrateRecentFiles(projectId) {
    if (get().recentFiles[projectId] !== undefined) return
    set((s) => ({ recentFiles: { ...s.recentFiles, [projectId]: readRecent(projectId) } }))
  }
})
