// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { sessionRoot, type DiffLine, type InlineDoc, type ViewerProject } from '@shared/protocol'
import type { GlancePic, GlanceTarget, State } from '../types'
import { imageDoc } from '../../components/thread/prose/inlineDoc'
import { resolveViewerPath } from '../../components/lib/viewerPath'
import type { Slice } from './kit'

const api = window.api

export interface GlanceSlice {
  glance: GlanceTarget | null

  openFile(path: string, line?: number): void
  glanceFile(path: string, line?: number): void
  glanceInline(label: string, doc: InlineDoc): void
  glanceDiff(path: string, diff: DiffLine[], line?: number): void
  glancePics(pics: GlancePic[], at: number): void
  glanceStep(dir: 1 | -1): void
  closeGlance(): void
  promoteGlance(): void
}

export function resolveActive(s: Pick<State, 'sessions' | 'activeId'>, path: string): string {
  const sess = s.sessions.find((x) => x.id === s.activeId)
  return resolveViewerPath(sess && sessionRoot(sess), path, window.api.homeDir)
}

export function resolveAndNote(
  s: Pick<State, 'sessions' | 'projects' | 'activeId' | 'noteRecentFile'>,
  path: string
): string {
  const sess = s.sessions.find((x) => x.id === s.activeId)
  if (sess) s.noteRecentFile(sess.projectId, path, 'viewed')
  return resolveActive(s, path)
}

export function viewerProject(s: Pick<State, 'sessions' | 'projects' | 'activeId'>): ViewerProject | undefined {
  const pid = s.sessions.find((x) => x.id === s.activeId)?.projectId
  const p = s.projects.find((x) => x.id === pid)
  return p && { id: p.id, name: p.name, path: p.path }
}

export const createGlanceSlice: Slice<GlanceSlice> = (set, get) => ({
  glance: null,

  openFile: (path, line) =>
    api.openFileViewer({ path: resolveAndNote(get(), path), line, project: viewerProject(get()) }),

  glanceFile: (path, line) => set({ glance: { path: resolveAndNote(get(), path), line } }),
  glanceInline: (label, doc) => set({ glance: { path: label, inline: doc } }),
  glanceDiff: (path, diff, line) => set({ glance: { path: resolveAndNote(get(), path), line, diff } }),
  glancePics: (pics, at) => {
    const pic = pics[at]!
    const label = pic.label.replaceAll('/', '\u2215')
    set({ glance: { path: label, inline: imageDoc(pic.src), walk: { pics, at } } })
  },
  glanceStep: (dir) => {
    const walk = get().glance?.walk
    if (!walk) return
    const at = walk.at + dir
    if (at >= 0 && at < walk.pics.length) get().glancePics(walk.pics, at)
  },
  closeGlance: () => set({ glance: null }),
  promoteGlance: () => {
    const g = get().glance
    if (!g) return
    if (g.inline) api.openFileViewer({ path: g.path, inline: g.inline, project: viewerProject(get()) })
    else get().openFile(g.path, g.line)
    set({ glance: null })
  }
})
