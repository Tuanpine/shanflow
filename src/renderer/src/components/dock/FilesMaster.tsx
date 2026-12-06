// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { InAppPlacement } from '@shared/protocol'
import { useStore } from '../../store'
import { useShallow } from 'zustand/react/shallow'
import { filesRoot, filesWorktree } from '../../store/files-root'
import { FilesRootLabel } from '../../fileviewer/FilesRootLabel'
import { FileTreeBrowser } from '../../fileviewer/FileTreeBrowser'
import { SurfaceHead } from '../lib/placement/SurfaceHead'
import { FILES_RUNGS, useFilesPlacement } from '../../fileviewer/filesPlacement'

export function FilesMaster({ placement }: { placement: InAppPlacement }): React.JSX.Element {
  const activeId = useStore((s) => s.activeId)
  const projectId = useStore(
    (s) =>
      (activeId ? s.sessions.find((x) => x.id === activeId)?.projectId : undefined) ??
      s.selectedProjectId ??
      s.projects[0]?.id
  )
  const project = useStore((s) => s.projects.find((p) => p.id === projectId))
  const projectPath = useStore((s) => filesRoot(s, projectId))
  const worktree = useStore(useShallow((s) => filesWorktree(s, projectId)))
  const filePath = useStore((s) => s.filesFile?.path ?? null)
  const revealDir = useStore((s) => s.filesDir)
  const browseFile = useStore((s) => s.browseFile)
  const compareFile = useStore((s) => s.compareFile)
  const showFileCommit = useStore((s) => s.showFileCommit)
  const hideFiles = useStore((s) => s.hideFiles)
  const onPlacement = useFilesPlacement()
  const ownHead = placement !== 'full' || filePath == null

  const rel =
    filePath && projectPath && filePath.startsWith(`${projectPath}/`) ? filePath.slice(projectPath.length + 1) : undefined

  return (
    <>
      <SurfaceHead
        dock
        title={<span className="files-title">Files</span>}
        meta={project && <FilesRootLabel name={project.name} worktree={worktree} />}
        placement={placement}
        allowedModes={ownHead ? FILES_RUNGS : []}
        onPlacement={onPlacement}
        switcherLabel="Files placement"
        {...(ownHead ? { onClose: hideFiles, closeTitle: 'Close Files' } : {})}
      />
      <div className="fv-rail glx-tree">
        <FileTreeBrowser
          root={projectPath}
          selectedPath={rel}
          revealDir={revealDir}
          onSelect={(p) => browseFile(p)}
          onCompare={(p, branch) => projectPath && compareFile(`${projectPath}/${p}`, branch)}
          onHistory={activeId && projectPath ? (p, c) => showFileCommit(`${projectPath}/${p}`, c) : undefined}
        />
      </div>
    </>
  )
}
