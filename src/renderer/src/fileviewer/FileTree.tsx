// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { createContext, useCallback, useContext, useEffect, useRef } from 'react'
import type { DirEntry } from '@shared/protocol'
import { FileTypeIcon } from '../components/icons'
import { GitWord, gitClass, gitMarkOf, gitPathTip, type GitMark } from '../components/lib/gitStatus'
import { useGitFiles } from '../components/lib/useGitFiles'
import { isCmdOrCtrl } from '../components/lib/keyboard'
import { TreeRowMenu, useRowMenu, type TreeMenuActs } from './TreeRowMenu'
import { flatFiles, type TreeFilterResult } from './treeFilter'
import type { FileTreeModel } from './useFileTree'

const Chevron = (): React.JSX.Element => (
  <svg className="chev" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.5">
    <path d="M3 1.5L7 5l-4 3.5" />
  </svg>
)
const DirIcon = (): React.JSX.Element => (
  <svg className="dir-ico" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.2">
    <path d="M2 4.2h3.2l1.1 1.3H12v6.3H2z" />
  </svg>
)

const TreeGit = createContext<(rel: string) => GitMark | null>(() => null)
const MenuFor = createContext<string | null>(null)

const depthStyle = (depth: number): React.CSSProperties =>
  ({ ['--d' as string]: depth }) as React.CSSProperties

const enterActivates = (run: () => void) => (e: React.KeyboardEvent): void => {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault()
    run()
  }
}

export function FileTree({
  tree,
  selectedPath,
  onSelect,
  projectPath,
  acts,
  onPickDir,
  view = 'folder',
  filter = null
}: {
  tree: FileTreeModel
  selectedPath?: string | undefined
  onSelect: (path: string) => void
  onPickDir?: ((dirPath: string) => void) | undefined
  projectPath?: string | undefined
  acts?: Omit<TreeMenuActs, 'onOpen'> | undefined
  view?: 'folder' | 'flat'
  filter?: TreeFilterResult | null
}): React.JSX.Element {
  const railRef = useRef<HTMLDivElement>(null)
  const { menu, close: closeMenu, onContextMenu: onCtxMenu, onMenuKey } = useRowMenu()
  const gitFile = useGitFiles()
  const markOf = useCallback(
    (rel: string) => gitMarkOf(gitFile(projectPath ? `${projectPath}/${rel}` : undefined)),
    [gitFile, projectPath]
  )

  const onRailKey = (e: React.KeyboardEvent): void => {
    const rail = railRef.current
    if (!rail || e.altKey || isCmdOrCtrl(e)) return
    if (onMenuKey(e)) return
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') foldKey(e, tree.toggle)
    else travelKey(e, rail, onSelect)
  }

  return (
    <TreeGit.Provider value={markOf}>
    <MenuFor.Provider value={menu?.path ?? null}>
    <div
      className="fvr-body"
      role="tree"
      aria-label="Files"
      ref={railRef}
      onKeyDown={onRailKey}
      onContextMenu={onCtxMenu}
    >
      {view === 'flat' ? (
        flatFiles(tree.children, filter).map((e) => (
          <FileRow
            key={e.path}
            entry={e}
            depth={0}
            active={selectedPath === e.path}
            onSelect={onSelect}
          />
        ))
      ) : (
        <TreeLevel
          dirPath=""
          depth={0}
          tree={tree}
          filter={filter}
          selectedPath={selectedPath}
          onSelect={onSelect}
          onPickDir={onPickDir}
        />
      )}
      {menu && (
        <TreeRowMenu
          menu={menu}
          projectPath={projectPath}
          acts={{ git: false, ...acts, onOpen: onSelect }}
          onClose={closeMenu}
        />
      )}
    </div>
    </MenuFor.Provider>
    </TreeGit.Provider>
  )
}

function TreeLevel({
  dirPath,
  depth,
  tree,
  filter,
  selectedPath,
  onSelect,
  onPickDir
}: {
  dirPath: string
  depth: number
  tree: FileTreeModel
  filter: TreeFilterResult | null
  selectedPath: string | undefined
  onSelect: (path: string) => void
  onPickDir: ((dirPath: string) => void) | undefined
}): React.JSX.Element | null {
  const entries = tree.children[dirPath]
  if (!entries) return null
  const kept = filter
    ? entries.filter((e) => (e.kind === 'file' ? filter.files.has(e.path) : filter.dirs.has(e.path)))
    : entries
  return (
    <>
      {kept.map((e) =>
        e.kind === 'dir' ? (
          <DirNode
            key={e.path}
            entry={e}
            depth={depth}
            tree={tree}
            filter={filter}
            selectedPath={selectedPath}
            onSelect={onSelect}
            onPickDir={onPickDir}
          />
        ) : (
          <FileRow key={e.path} entry={e} depth={depth} active={selectedPath === e.path} onSelect={onSelect} />
        )
      )}
    </>
  )
}

function DirNode({
  entry,
  depth,
  tree,
  filter,
  selectedPath,
  onSelect,
  onPickDir
}: {
  entry: DirEntry
  depth: number
  tree: FileTreeModel
  filter: TreeFilterResult | null
  selectedPath: string | undefined
  onSelect: (path: string) => void
  onPickDir: ((dirPath: string) => void) | undefined
}): React.JSX.Element {
  const open = filter ? true : tree.isExpanded(entry.path)
  const picked = selectedPath === entry.path
  const menuOn = useContext(MenuFor) === entry.path
  const pick = (): void => {
    tree.toggle(entry.path)
    onPickDir?.(entry.path)
  }
  return (
    <div className={`tnode${open ? '' : ' collapsed'}`}>
      <div
        className={`dir-row${picked ? ' cur' : ''}${entry.ignored ? ' ignored' : ''}${menuOn ? ' menu-for' : ''}`}
        role="treeitem"
        aria-expanded={open}
        aria-selected={picked}
        aria-level={depth + 1}
        tabIndex={-1}
        data-dir={entry.path}
        style={depthStyle(depth)}
        onClick={pick}
        onKeyDown={enterActivates(pick)}
        data-tip={gitPathTip(entry.path, entry.ignored ? 'ign' : null)}
      >
        <Chevron />
        <DirIcon />
        <span className="fc-leaf">{entry.name}</span>
        <GitWord mark={entry.ignored ? 'ign' : null} />
      </div>
      {open && (
        <div className="dir-kids" role="group">
          <TreeLevel
            dirPath={entry.path}
            depth={depth + 1}
            tree={tree}
            filter={filter}
            selectedPath={selectedPath}
            onSelect={onSelect}
            onPickDir={onPickDir}
          />
        </div>
      )}
    </div>
  )
}

function FileRow({
  entry,
  depth,
  active,
  onSelect
}: {
  entry: DirEntry
  depth: number
  active: boolean
  onSelect: (path: string) => void
}): React.JSX.Element {
  const ref = useRef<HTMLDivElement>(null)
  const markOf = useContext(TreeGit)
  const mark = entry.ignored ? 'ign' : markOf(entry.path)
  const menuOn = useContext(MenuFor) === entry.path
  useEffect(() => {
    if (active) ref.current?.scrollIntoView?.({ block: 'nearest' })
  }, [active])
  return (
    <div
      ref={ref}
      className={`ffile${active ? ' cur' : ''}${entry.ignored ? ' ignored' : ''}${menuOn ? ' menu-for' : ''}`}
      role="treeitem"
      aria-level={depth + 1}
      aria-selected={active}
      tabIndex={active ? 0 : -1}
      data-path={entry.path}
      style={depthStyle(depth)}
      onClick={() => onSelect(entry.path)}
      onKeyDown={enterActivates(() => onSelect(entry.path))}
      data-tip={gitPathTip(entry.path, mark)}
    >
      <FileTypeIcon name={entry.name} />
      <span className={mark ? `fn ${gitClass(mark)}` : 'fn'}>{entry.name}</span>
      <GitWord mark={mark} />
    </div>
  )
}

function foldKey(e: React.KeyboardEvent, toggle: (dirPath: string) => void): void {
  const dir = (e.target as HTMLElement).closest('.dir-row') as HTMLElement | null
  const path = dir?.dataset['dir']
  if (!dir || path === undefined) return
  const open = dir.getAttribute('aria-expanded') === 'true'
  if ((e.key === 'ArrowRight' && !open) || (e.key === 'ArrowLeft' && open)) {
    e.preventDefault()
    toggle(path)
  }
}

function travelKey(e: React.KeyboardEvent, rail: HTMLElement, onSelect: (path: string) => void): void {
  const key = e.key
  if (key !== 'ArrowDown' && key !== 'ArrowUp' && key !== 'Home' && key !== 'End') return
  const rows = [...rail.querySelectorAll<HTMLElement>('.ffile, .dir-row')]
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
  if (path !== undefined) onSelect(path)
}
