// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useMemo, useRef, useState } from 'react'
import { buildChangesTree, collectFolderPaths } from './changesTree'
import type { FileChange } from '@shared/protocol'
import { FlatRow, TreeNodes, type CommitPick } from './ChangesTreeRows'
import { TreeControls, type FileView } from './TreeControls'
import { isCmdOrCtrl } from '../lib/keyboard'
import { collapseStep, expandStep, folderOf } from '../lib/treeCollapse'
import { trace } from '../lib/trace'
import type { TreeMenuTarget } from '../../fileviewer/TreeRowMenu'
import { FindingMarks } from './FindingCount'
import type { FileMark } from './findings'

export { formatSizeDelta } from './ChangesTreeRows'

const log = trace('changes')

const VIEW_KEY = 'changesFileView'
const loadView = (): FileView => (localStorage.getItem(VIEW_KEY) === 'folder' ? 'folder' : 'flat')
const NO_COLLAPSE = new Set<string>()

export function ChangesBrowser({
  files,
  selectedPath,
  onSelect: onSelectProp,
  commit = null,
  onRowContext,
  marks
}: {
  files: FileChange[]
  selectedPath?: string | undefined
  onSelect: (f: FileChange) => void
  commit?: CommitPick | null
  onRowContext?: ((t: TreeMenuTarget) => void) | undefined
  marks?: ReadonlyMap<string, FileMark> | undefined
}): React.JSX.Element {
  const [view, setView] = useState<FileView>(loadView)
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set())
  const [filterOpen, setFilterOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [hideUntracked, setHideUntracked] = useState(false)
  const [selectedDir, setSelectedDir] = useState<string | undefined>(undefined)
  useEffect(() => setSelectedDir(undefined), [selectedPath])
  const onSelect = (f: FileChange): void => {
    log('file.open', { path: f.path, view })
    setSelectedDir(undefined)
    onSelectProp(f)
  }
  const setViewPersist = (v: FileView): void => {
    log('view.toggle', { view: v })
    setView(v)
    localStorage.setItem(VIEW_KEY, v)
  }
  const toggleFolder = (path: string): void =>
    setCollapsed((prev) => {
      const next = new Set(prev)
      const collapsing = !next.has(path)
      next.has(path) ? next.delete(path) : next.add(path)
      log('folder.toggle', { path, collapsed: collapsing })
      return next
    })

  const q = query.trim().toLowerCase()
  const hasUntracked = useMemo(() => files.some((f) => f.changeType === 'N'), [files])
  const shownFiles = useMemo(() => {
    let list = hideUntracked ? files.filter((f) => f.changeType !== 'N') : files
    if (q) list = list.filter((f) => f.path.toLowerCase().includes(q))
    return list
  }, [files, q, hideUntracked])
  const tree = useMemo(
    () => (view === 'folder' ? buildChangesTree(shownFiles, { compact: true }) : []),
    [view, shownFiles]
  )
  const allFolders = useMemo(() => collectFolderPaths(tree), [tree])
  const includedCount = commit ? files.filter((f) => commit.included.has(f.path)).length : 0
  const treeCollapsed = q ? NO_COLLAPSE : collapsed
  const noMatch = !!q && shownFiles.length === 0

  const open = new Set(allFolders.filter((d) => !collapsed.has(d)))
  const ancestors = (p: string): string[] => allFolders.filter((d) => p.startsWith(`${d}/`))
  const toExpand = expandStep(open, selectedDir, allFolders, ancestors)
  const openOnly = (keep: ReadonlySet<string>): void => setCollapsed(new Set(allFolders.filter((d) => !keep.has(d))))
  const collapseFolders = (): void => {
    log('folder.collapse', { open: open.size })
    openOnly(collapseStep(open, selectedDir ?? folderOf(selectedPath, ancestors), ancestors))
  }
  const expandFolders = (): void => {
    log('folder.expand', { open: open.size })
    openOnly(toExpand)
  }

  const openFilter = (): void => {
    log('filter.toggle', { open: true })
    setFilterOpen(true)
  }
  const closeFilter = (): void => {
    log('filter.toggle', { open: false })
    setQuery('')
    setFilterOpen(false)
  }
  const toggleUntracked = (): void =>
    setHideUntracked((hide) => {
      log('untracked.toggle', { hide: !hide })
      return !hide
    })

  const onCtx = (e: React.MouseEvent): void => {
    if (!onRowContext) return
    const row = (e.target as Element).closest<HTMLElement>('.rfile, .dir-row')
    const path = row?.dataset['path'] ?? row?.dataset['dir']
    if (!row || path === undefined) return
    e.preventDefault()
    onRowContext({
      pos: { x: e.clientX, y: e.clientY },
      path,
      kind: row.classList.contains('dir-row') ? 'dir' : 'file'
    })
  }

  const railRef = useRef<HTMLDivElement>(null)
  const byPath = useMemo(() => new Map(files.map((f) => [f.path, f])), [files])
  const onRailKey = (e: React.KeyboardEvent): void => {
    const rail = railRef.current
    if (!rail || e.altKey || isCmdOrCtrl(e)) return
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') foldKey(e, toggleFolder)
    else
      travelKey(e, rail, (path) => {
        const f = byPath.get(path)
        if (f) onSelect(f)
      })
  }

  return (
    <>
      <TreeControls
        view={view}
        onView={setViewPersist}
        folders={{
          show: view === 'folder' && allFolders.length > 0,
          canCollapse: open.size > 0,
          canExpand: toExpand.size > open.size,
          onCollapse: collapseFolders,
          onExpand: expandFolders
        }}
        filter={{ open: filterOpen, query, setQuery, onOpen: openFilter, close: closeFilter }}
        untracked={{ has: hasUntracked, hidden: hideUntracked, toggle: toggleUntracked }}
      />
      {commit && (
        <div className="tree-lbl">
          <span className="lbl">Include in commit</span>
          <span className="n">
            {includedCount} of {files.length}
          </span>
          {commit.setAll && (
            <button
              className="keep-bulk"
              onClick={() => commit.setAll!(includedCount < files.length)}
              data-tip={includedCount < files.length ? 'Include all' : 'Include none'}
            >
              {includedCount < files.length ? 'all' : 'none'}
            </button>
          )}
        </div>
      )}
      <FindingMarks value={marks}>
        <div className="tree-scroll" onContextMenu={onCtx}>
          {noMatch ? (
            <div className="tf-none">No files or folders match.</div>
          ) : view === 'folder' ? (
            <div
              className="rfiles tree"
              role="tree"
              aria-label="Changed files by folder"
              ref={railRef}
              onKeyDown={onRailKey}
            >
              <TreeNodes
                nodes={tree}
                depth={0}
                collapsed={treeCollapsed}
                toggle={(path) => {
                  toggleFolder(path)
                  setSelectedDir(path)
                }}
                selectedPath={selectedDir ?? selectedPath}
                onSelect={onSelect}
                commit={commit}
              />
            </div>
          ) : (
            <div
              className="rfiles"
              role="listbox"
              aria-label="Changed files"
              ref={railRef}
              onKeyDown={onRailKey}
            >
              {shownFiles.map((f) => (
                <FlatRow
                  key={f.path}
                  f={f}
                  active={selectedPath === f.path}
                  onOpen={() => onSelect(f)}
                  commit={commit}
                />
              ))}
            </div>
          )}
        </div>
      </FindingMarks>
    </>
  )
}

function foldKey(e: React.KeyboardEvent, toggle: (path: string) => void): void {
  const dir = (e.target as HTMLElement).closest('.dir-row') as HTMLElement | null
  const path = dir?.dataset['dir']
  if (!dir || path === undefined) return
  const open = dir.classList.contains('open')
  if ((e.key === 'ArrowRight' && !open) || (e.key === 'ArrowLeft' && open)) {
    e.preventDefault()
    toggle(path)
  }
}

function travelKey(e: React.KeyboardEvent, rail: HTMLElement, selectPath: (path: string) => void): void {
  const key = e.key
  if (key !== 'ArrowDown' && key !== 'ArrowUp' && key !== 'Home' && key !== 'End') return
  const rows = [...rail.querySelectorAll<HTMLElement>('.rfile, .dir-row')]
  if (rows.length === 0) return
  e.preventDefault()
  const at = rows.indexOf(document.activeElement as HTMLElement)
  const next =
    key === 'Home' ? 0
    : key === 'End' ? rows.length - 1
    : at === -1 ? 0
    : Math.min(rows.length - 1, Math.max(0, at + (key === 'ArrowDown' ? 1 : -1)))
  const row = rows[next]!
  row.focus()
  const path = row.dataset['path']
  if (path !== undefined) selectPath(path)
}
