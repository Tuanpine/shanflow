// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useRef, type ReactNode } from 'react'
import type { GitCommit, ViewerProject } from '@shared/protocol'
import { docZoom } from '../fontScale'
import { DragEdge } from '../components/lib/placement/DragEdge'
import { listWidth, setToolWidth } from '../components/lib/placement/widths'
import { FileTreeBrowser } from './FileTreeBrowser'
import { FILES_TREE } from './filesPlacement'
import { FilesPick } from './FilesPick'
import { FilesRootLabel } from './FilesRootLabel'

const treeWidth = listWidth('files', FILES_TREE)

export function WindowSplit({
  project,
  maximized,
  openPath,
  onOpen,
  onCompare,
  onHistory,
  bar,
  children
}: {
  project: ViewerProject | null
  maximized: boolean
  openPath: string | null | undefined
  onOpen: (path: string) => void
  onCompare: (path: string, branch: string) => void
  onHistory?: ((path: string, commit: GitCommit) => void) | undefined
  bar: ReactNode
  children: ReactNode
}): React.JSX.Element {
  const treeRef = useRef<HTMLElement>(null)
  const root = project ? `${project.path}/` : ''
  return (
    <div className="fv-split-row">
      {project && !maximized && (
        <aside ref={treeRef} className="fv-tree-col" style={{ width: treeWidth }} aria-label={`Files — ${project.name}`}>
          <div className="fv-top fv-top-tree drag">
            <span className="fvr-title">Files</span>
            <FilesRootLabel name={project.name} worktree={project.worktree} />
          </div>
          <div className="fv-rail glx-tree">
            <FileTreeBrowser
              root={project.path}
              selectedPath={openPath?.startsWith(root) ? openPath.slice(root.length) : undefined}
              onSelect={(rel) => onOpen(root + rel)}
              onCompare={(rel, branch) => onCompare(root + rel, branch)}
              onHistory={onHistory && ((rel, c) => onHistory(root + rel, c))}
            />
          </div>
          <DragEdge
            side="right"
            label="Resize the tree"
            min={() => FILES_TREE.min}
            max={() => FILES_TREE.max}
            width={() => treeRef.current!.getBoundingClientRect().width / docZoom()}
            set={(px) => setToolWidth('files', 'list', px)}
          />
        </aside>
      )}
      <div className="fv-col">
        <div className="fv-top fv-top-read drag">{bar}</div>
        {children}
        {project && openPath == null && <FilesPick />}
      </div>
    </div>
  )
}
