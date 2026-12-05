// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { FileOpenRequest, FindInPageOptions } from '@shared/protocol'
import { readFileForViewer } from '../../file-viewer/file-viewer'
import { resolveProjectPaths } from '../../file-viewer/resolve-paths'
import { mountDemo } from '../../file-viewer/demo-protocol'
import { viewerRoots } from '../../allowed-root'
import {
  findInViewer,
  markViewerReady,
  openFileViewer,
  stopFindInViewer,
  unwatchViewerFile,
  watchViewerFile
} from '../../windows/file-viewer-window'
import type { HandlerContext, HandlersFor } from '../handler-context'

export function fileViewerHandlers(
  ctx: HandlerContext
): HandlersFor<
  | 'openFileViewer'
  | 'readFile'
  | 'fileViewerReady'
  | 'findInPage'
  | 'stopFindInPage'
  | 'watchViewerFile'
  | 'unwatchViewerFile'
  | 'mountDemo'
  | 'listProjectDir'
  | 'filterProjectFiles'
  | 'resolveProjectPaths'
  | 'ignoreProjectFiles'
> {
  return {
    openFileViewer: (req: FileOpenRequest) => openFileViewer(req),
    readFile: (path: string, line?: number) => readFileForViewer(path, line),
    fileViewerReady: () => markViewerReady(),
    findInPage: (text: string, options?: FindInPageOptions) => findInViewer(text, options),
    stopFindInPage: () => stopFindInViewer(),
    watchViewerFile: (path: string) => watchViewerFile(path),
    unwatchViewerFile: (path: string) => unwatchViewerFile(path),
    mountDemo: (path: string) => mountDemo(path, viewerRoots(ctx.projectStore)),
    listProjectDir: (projectId: string, relDir: string) => ctx.manager.composerReads.listProjectDir(projectId, relDir),
    filterProjectFiles: (projectId: string, query: string) => ctx.manager.composerReads.filterProjectFiles(projectId, query),
    resolveProjectPaths: (projectId: string, paths: string[]) =>
      resolveProjectPaths(paths, ctx.projectStore.getProject(projectId)?.path),
    ignoreProjectFiles: (projectId: string, paths: string[]) => ctx.manager.vcs.ignoreProjectFiles(projectId, paths)
  }
}
