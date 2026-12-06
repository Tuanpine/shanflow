// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { InAppPlacement } from '@shared/protocol'
import type { FilesFile, State } from '../types'
import { isDockShownView, panelOpen, reviewDockShown } from '../dock-visibility'
import { registerToolSlot } from '../tool-slot'
import { trace } from '../../components/lib/trace'
import { resolveAndNote, viewerProject } from './glance'
import type { Slice, StoreGet, StoreSet } from './kit'

const log = trace('store')

export function filesShownAt(s: State): InAppPlacement | null {
  if (s.filesAt) return s.filesAt
  return s.panelFacet === 'files' && panelOpen(s) && isDockShownView(s.view) && !reviewDockShown(s) ? 'dock' : null
}

export function filesGiveWay(s: Pick<State, 'filesAt' | 'filesFile'>): Partial<State> {
  return {
    ...(s.filesAt ? { filesAt: null } : {}),
    ...(s.filesFile ? { filesFile: null } : {})
  }
}

export interface FilesPlaceSlice {
  filesAt: 'float' | 'full' | null
  filesFile: FilesFile | null
  filesDir: { rel: string } | null

  browseFile(path: string, line?: number): void
  compareFile(path: string, branch: string): void
  browseFolder(rel: string): void
  closeFilesFile(): void
  showFiles(placement?: InAppPlacement): void
  placeFiles(placement: InAppPlacement): void
  hideFiles(): void
  openFilesWindow(): void
  toggleFiles(): void
}

function takeSlot(set: StoreSet, get: StoreGet, at: InAppPlacement): void {
  const s = get()
  s.showSide()
  if (at === 'float') {
    if (panelOpen(s)) s.toggleDockCollapsed()
  } else {
    s.setPanelFacet('files')
    if (at === 'dock' && get().dockCollapsed) get().toggleDockCollapsed()
  }
  set({
    filesAt: at === 'dock' ? null : at,
    reviewFull: false,
    reviewFloat: false,
    reviewDocked: false,
    ...(s.activeId != null && !isDockShownView(s.view) ? { view: 'session' } : {})
  })
}

export const createFilesPlaceSlice: Slice<FilesPlaceSlice> = (set, get) => ({
  filesAt: null,
  filesFile: null,
  filesDir: null,

  browseFile: (path, line) => {
    const s = get()
    const file = { path: resolveAndNote(s, path), line }
    log('browseFile', { at: filesShownAt(s) })
    if (filesShownAt(s) == null) s.summonTool('files')
    set({ filesFile: file, ...(s.glance ? { glance: null } : {}) })
  },

  browseFolder: (rel) => {
    const s = get()
    log('browseFolder', { at: filesShownAt(s) })
    if (filesShownAt(s) == null) s.summonTool('files')
    set({ filesDir: { rel }, filesFile: null, ...(s.glance ? { glance: null } : {}) })
  },

  compareFile: (path, branch) => {
    const s = get()
    log('compareFile', { at: filesShownAt(s) })
    if (filesShownAt(s) == null) s.summonTool('files')
    set({ filesFile: { path, compare: branch }, ...(s.glance ? { glance: null } : {}) })
  },

  closeFilesFile: () => set({ filesFile: null }),

  showFiles: (placement) => {
    const at = placement ?? filesShownAt(get()) ?? get().placements.files
    log('showFiles', { at })
    get().rememberPlacement('files', at)
    takeSlot(set, get, at)
  },

  placeFiles: (placement) => {
    log('placeFiles', { from: filesShownAt(get()), to: placement })
    get().showFiles(placement)
  },

  hideFiles: () => {
    const s = get()
    log('hideFiles', { at: filesShownAt(s) })
    if (s.panelFacet === 'files' && panelOpen(s)) s.toggleDockCollapsed()
    set({ filesAt: null, filesFile: null })
  },

  openFilesWindow: () => {
    const s = get()
    const f = s.filesFile
    if (f) s.openFile(f.path, f.line)
    else void window.api.openFileViewer({ project: viewerProject(s) })
    s.hideFiles()
  },

  toggleFiles: () => {
    const s = get()
    const at = filesShownAt(s)
    if (s.sideHidden && at !== 'full') {
      s.showSide()
      if (at) return
    }
    if (at) s.hideFiles()
    else s.summonTool('files')
  }
})

registerToolSlot('files', {
  show: (s, p) => s.showFiles(p),
  hide: (s) => s.hideFiles()
})
