// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useRef, useState } from 'react'
import { useStore } from '../store'
import { useShallow } from 'zustand/react/shallow'
import { filesRoot, filesWorktree } from '../store/files-root'
import { FilesRootLabel } from '../fileviewer/FilesRootLabel'
import { FileTreeBrowser } from '../fileviewer/FileTreeBrowser'
import { FilesReader, type FilesMode } from '../fileviewer/FilesReader'
import { FvThread } from '../fileviewer/FvThread'
import { FileTypeIcon } from './icons'
import { GitWord, gitClass, gitMarkOf, gitPathTip } from './lib/gitStatus'
import { useGitFiles } from './lib/useGitFiles'
import { ESC, ownKeyTip } from './lib/keyHint'

function resolveAbs(projectPath: string, rel: string): string {
  return rel.startsWith('/') ? rel : `${projectPath}/${rel}`
}

export function FilesView(): React.JSX.Element {
  const relPath = useStore((s) => s.filesPath)
  const project = useStore((s) => s.projects.find((p) => p.id === s.filesProjectId))
  const root = useStore((s) => filesRoot(s, s.filesProjectId))
  const worktree = useStore(useShallow((s) => filesWorktree(s, s.filesProjectId)))
  const selectFilesPath = useStore((s) => s.selectFilesPath)
  const activeId = useStore((s) => s.activeId)
  const closeFiles = useStore((s) => s.closeFiles)

  const [mode, setMode] = useState<FilesMode>('full')
  const [dockFiles, setDockFiles] = useState(false)
  const [minimized, setMinimized] = useState(false)
  const minPrev = useRef<FilesMode>('popover')

  useEffect(() => {
    setDockFiles(false)
    setMinimized(false)
  }, [relPath])

  const hasFile = !!relPath
  const hasSession = !!activeId
  const absPath = relPath && root ? resolveAbs(root, relPath) : undefined
  const fileName = relPath?.split('/').pop() ?? ''

  const changeMode = (m: FilesMode): void => {
    setMode(m)
    setDockFiles(false)
    setMinimized(false)
  }
  const minimize = (): void => {
    if (mode !== 'full') minPrev.current = mode
    setMode('full')
    setDockFiles(false)
    setMinimized(true)
  }
  const restore = (): void => {
    setMode(minPrev.current)
    setMinimized(false)
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape') return
      const s = useStore.getState()
      if (s.settingsOpen || s.commandPalette || s.magnify || s.glance) return
      if (hasFile && (mode === 'popover' || mode === 'float')) {
        changeMode('full')
        return
      }
      if (hasSession) closeFiles()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [hasFile, mode, hasSession, closeFiles])

  const onScrimClick = (e: React.MouseEvent): void => {
    if (
      hasFile &&
      (mode === 'popover' || mode === 'float') &&
      !(e.target as HTMLElement).closest('.fv-main')
    ) {
      changeMode('full')
    }
  }

  const effectiveMode: FilesMode = hasFile ? mode : 'full'
  const cls = ['fv', `mode-${effectiveMode}`]
  if (!hasFile) cls.push('no-file')
  if (!hasSession) cls.push('no-session')
  if (hasFile && dockFiles) cls.push('dock-files')
  if (hasFile && minimized) cls.push('has-min')

  return (
    <div className={cls.join(' ')} onClick={onScrimClick}>
      {hasSession && (
        <button
          className="fv-session-bar"
          data-tip="Back to session" {...ownKeyTip(ESC)}
          aria-label="Back to the session"
          onClick={closeFiles}
        >
          <svg className="chev" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <path d="M10 3.5 5.5 8 10 12.5" />
          </svg>
          <span className="lbl">Session</span>
        </button>
      )}

      <div className="fv-split">
        {hasSession && <FvThread sessionId={activeId} />}

        <div className="fv-main">
          {absPath && (
            <FilesReader
              key={absPath}
              path={absPath}
              mode={mode}
              onMode={changeMode}
              onBack={() => setDockFiles(true)}
              onMinimize={minimize}
              onOpenWindow={() =>
                void window.api.openFileViewer({
                  path: absPath,
                  ...(project && root && { project: { id: project.id, name: project.name, path: root } })
                })
              }
            />
          )}
        </div>

        <div className="fv-pick">
          <div>
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3">
              <path d="M4 2h5l3 3v9H4z" strokeLinejoin="round" />
              <path d="M9 2v3h3" />
            </svg>
            <div className="rp-t">Pick a file to view</div>
            <div className="rp-s">Choose one from the tree — its content opens here.</div>
          </div>
        </div>

        <aside className="fv-rail" aria-label={`Files — ${project?.name ?? 'project'}`}>
          <div className="fvr-head">
            <span className="fvr-title">Files</span>
            {project && <FilesRootLabel name={project.name} worktree={worktree} />}
          </div>
          <FileTreeBrowser
            root={root}
            selectedPath={relPath ?? undefined}
            onSelect={selectFilesPath}
          />
        </aside>
      </div>

      <MinPill name={fileName} absPath={absPath} onRestore={restore} />
    </div>
  )
}

function MinPill({ name, absPath, onRestore }: { name: string; absPath: string | undefined; onRestore: () => void }): React.JSX.Element {
  const mark = gitMarkOf(useGitFiles()(absPath))
  return (
    <button className="fv-min-pill" onClick={onRestore} data-tip={gitPathTip('Restore', mark)}>
      <FileTypeIcon name={name} />
      <span className={mark ? `fn ${gitClass(mark)}` : 'fn'}>{name}</span>
      <GitWord mark={mark} />
    </button>
  )
}
