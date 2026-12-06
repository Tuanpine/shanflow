// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { Fragment, useEffect, useRef, type RefObject } from 'react'
import { collectFiles, type FileNode, type FolderNode, type TreeNode } from './changesTree'
import type { ChangeType, FileChange } from '@shared/protocol'
import { trace } from '../lib/trace'
import { FileTypeIcon } from '../icons'
import { gitClass, gitMarkOf } from '../lib/gitStatus'
import { Facts } from '../lib/FactDot'
import { FindingCount } from './FindingCount'

const vcsLog = trace('vcs')

const modClass: Record<ChangeType, string> = { M: 'm', A: 'a', D: 'd', N: 'n', R: 'r' }
const modName: Record<ChangeType, string> = {
  M: 'Modified',
  A: 'New · tracked',
  D: 'Deleted',
  N: 'New · untracked',
  R: 'Renamed'
}

export function formatSizeDelta(bytes = 0): string {
  const sign = bytes < 0 ? '−' : '+'
  const kb = Math.abs(bytes) / 1024
  const val = kb >= 10 ? Math.round(kb) : Math.round(kb * 10) / 10
  return `${sign}${val} KB`
}

export type CommitPick = {
  included: Set<string>
  onToggle: (path: string) => void
  partial?: ((path: string) => boolean) | undefined
  setAll?: ((all: boolean) => void) | undefined
  onTrack?: ((path: string) => void) | undefined
}

function useActiveRowRef(active: boolean): RefObject<HTMLDivElement | null> {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (active) ref.current?.scrollIntoView?.({ block: 'nearest' })
  }, [active])
  return ref
}

const depthStyle = (depth: number): React.CSSProperties =>
  ({ ['--d' as string]: depth }) as React.CSSProperties

const Mod = ({ f }: { f: FileChange }): React.JSX.Element => {
  const base = f.conflicted ? 'Conflicted' : modName[f.changeType]
  return <span className={`mod ${modClass[f.changeType]}`}><Facts text={f.binary ? `${base} · binary` : base} /></span>
}

const statusClass = (t: ChangeType): string =>
  t === 'A' ? ' a' : t === 'N' ? ' n' : t === 'D' ? ' del' : ''

const rowTitle = (f: FileChange): string =>
  f.changeType === 'R' && f.oldPath ? `Renamed from ${f.oldPath}` : f.path

const PathLabel = ({ f, flat }: { f: FileChange; flat: boolean }): React.JSX.Element => {
  const mark = gitMarkOf(f)
  return (
    <>
      <FileTypeIcon name={f.fileName} />
      <span className={mark ? `path ${gitClass(mark)}` : 'path'}>{flat ? f.path : f.fileName}</span>
    </>
  )
}

function RfileAdd({ path, onTrack }: { path: string; onTrack: (path: string) => void }): React.JSX.Element {
  return (
    <button
      className="rfile-add"
      type="button"
      data-tip="Track file"
      aria-label={`Add ${path} to version control`}
      onClick={(e) => {
        e.stopPropagation()
        onTrack(path)
      }}
    >
      <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round">
        <path d="M8 3.4v9.2M3.4 8h9.2" />
      </svg>
    </button>
  )
}

const Delta = ({ f }: { f: FileChange }): React.JSX.Element =>
  f.binary ? (
    <span className="delta bin" data-tip="Size change">
      {formatSizeDelta(f.sizeDelta)}
    </span>
  ) : (
    <span className="delta">
      {f.additions > 0 && <span className="plus">+{f.additions}</span>}
      {f.deletions > 0 && <span className="minus">−{f.deletions}</span>}
    </span>
  )

function Keep({ path, commit }: { path: string; commit: CommitPick }): React.JSX.Element {
  const inc = commit.included.has(path)
  const mixed = inc && (commit.partial?.(path) ?? false)
  const on = inc && !mixed
  const toggle = (): void => {
    vcsLog('stage.file', { path, include: !inc })
    commit.onToggle(path)
  }
  return (
    <span
      className={`keep${on ? ' on' : mixed ? ' mixed' : ''}`}
      role="checkbox"
      aria-checked={mixed ? 'mixed' : on}
      data-tip="Include in commit"
      aria-label={`Include ${path} in commit`}
      tabIndex={0}
      onClick={(e) => {
        e.stopPropagation()
        toggle()
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          e.stopPropagation()
          toggle()
        }
      }}
    >
      <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth={2.2}>
        <path d="M2 6.5L4.8 9 10 3.5" />
      </svg>
    </span>
  )
}

function FolderKeep({
  files,
  label,
  commit
}: {
  files: FileChange[]
  label: string
  commit: CommitPick
}): React.JSX.Element {
  const included = files.reduce((n, f) => n + (commit.included.has(f.path) ? 1 : 0), 0)
  const state = included === 0 ? 'off' : included === files.length ? 'on' : 'mixed'
  const toggle = (): void => {
    const turnOn = state !== 'on'
    vcsLog('stage.folder', { label, count: files.length, include: turnOn })
    for (const f of files) if (commit.included.has(f.path) !== turnOn) commit.onToggle(f.path)
  }
  return (
    <span
      className={`keep${state === 'on' ? ' on' : state === 'mixed' ? ' mixed' : ''}`}
      role="checkbox"
      aria-checked={state === 'mixed' ? 'mixed' : state === 'on'}
      data-tip={`Stage all in ${label}`}
      aria-label={`Stage everything in ${label}`}
      tabIndex={0}
      onClick={(e) => {
        e.stopPropagation()
        toggle()
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          e.stopPropagation()
          toggle()
        }
      }}
    >
      <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth={2.2}>
        <path d="M2 6.5L4.8 9 10 3.5" />
      </svg>
    </span>
  )
}

function fileRowKey(e: React.KeyboardEvent, path: string, onOpen: () => void, commit: CommitPick | null): void {
  if (e.target !== e.currentTarget || (e.key !== 'Enter' && e.key !== ' ')) return
  e.preventDefault()
  if (e.key === ' ' && commit) {
    vcsLog('stage.file', { path, include: !commit.included.has(path), via: 'space' })
    commit.onToggle(path)
  } else onOpen()
}

export function FlatRow({
  f,
  active,
  onOpen,
  commit
}: {
  f: FileChange
  active: boolean
  onOpen: () => void
  commit: CommitPick | null
}): React.JSX.Element {
  const ref = useActiveRowRef(active)
  const left = commit != null && !commit.included.has(f.path)
  const cls = `rfile flat${active ? ' sel' : ''}${statusClass(f.changeType)}${left ? ' out' : ''}`
  return (
    <div
      ref={ref}
      className={cls}
      role="option"
      aria-selected={active}
      tabIndex={active ? 0 : -1}
      data-path={f.path}
      onClick={onOpen}
      onKeyDown={(e) => fileRowKey(e, f.path, onOpen, commit)}
      data-tip={rowTitle(f)}
    >
      {commit && <Keep path={f.path} commit={commit} />}
      <Mod f={f} />
      <PathLabel f={f} flat />
      <FindingCount path={f.path} />
      <Delta f={f} />
      {commit?.onTrack && f.changeType === 'N' && <RfileAdd path={f.path} onTrack={commit.onTrack} />}
    </div>
  )
}

function TreeFileRow({
  f,
  depth,
  active,
  onOpen,
  commit
}: {
  f: FileChange
  depth: number
  active: boolean
  onOpen: () => void
  commit: CommitPick | null
}): React.JSX.Element {
  const ref = useActiveRowRef(active)
  const left = commit != null && !commit.included.has(f.path)
  const cls = `rfile${active ? ' sel' : ''}${statusClass(f.changeType)}${left ? ' out' : ''}`
  return (
    <div
      ref={ref}
      className={cls}
      role="treeitem"
      aria-level={depth + 1}
      aria-selected={active}
      tabIndex={active ? 0 : -1}
      data-path={f.path}
      style={depthStyle(depth)}
      onClick={onOpen}
      onKeyDown={(e) => fileRowKey(e, f.path, onOpen, commit)}
      data-tip={rowTitle(f)}
    >
      {commit && <Keep path={f.path} commit={commit} />}
      <Mod f={f} />
      <PathLabel f={f} flat={false} />
      <FindingCount path={f.path} />
      <Delta f={f} />
      {commit?.onTrack && f.changeType === 'N' && <RfileAdd path={f.path} onTrack={commit.onTrack} />}
    </div>
  )
}

function FolderRow({
  node,
  depth,
  collapsed,
  toggle,
  selectedPath,
  onSelect,
  commit
}: {
  node: FolderNode
  depth: number
  collapsed: Set<string>
  toggle: (path: string) => void
  selectedPath?: string | undefined
  onSelect: (f: FileChange) => void
  commit: CommitPick | null
}): React.JSX.Element {
  const open = !collapsed.has(node.path)
  const picked = selectedPath === node.path
  const segs = node.name.split('/')
  const leaf = segs.pop() ?? node.name
  return (
    <>
      <div
        className={`dir-row${open ? ' open' : ''}${picked ? ' sel' : ''}`}
        role="treeitem"
        aria-expanded={open}
        aria-selected={picked}
        aria-level={depth + 1}
        tabIndex={-1}
        data-dir={node.path}
        style={depthStyle(depth)}
        onClick={() => toggle(node.path)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            toggle(node.path)
          }
        }}
        data-tip={node.path}
      >
        <svg viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth={1.5}>
          <path d="M3 1.5L7 5l-4 3.5" />
        </svg>
        {commit && <FolderKeep files={collectFiles(node)} label={node.path} commit={commit} />}
        <svg className="dir-ico" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth={1.2}>
          <path d="M2 4.2h3.2l1.1 1.3H12v6.3H2z" />
        </svg>
        {segs.map((s, i) => (
          <Fragment key={i}>
            <span className="fc-dim">{s}</span>
            <span className="fc-sep">/</span>
          </Fragment>
        ))}
        <span className="fc-leaf">{leaf}</span>
      </div>
      {open && node.children.length > 0 && (
        <div role="group">
          <TreeNodes
            nodes={node.children}
            depth={depth + 1}
            collapsed={collapsed}
            toggle={toggle}
            selectedPath={selectedPath}
            onSelect={onSelect}
            commit={commit}
          />
        </div>
      )}
    </>
  )
}

export function TreeNodes({
  nodes,
  depth,
  collapsed,
  toggle,
  selectedPath,
  onSelect,
  commit
}: {
  nodes: TreeNode[]
  depth: number
  collapsed: Set<string>
  toggle: (path: string) => void
  selectedPath?: string | undefined
  onSelect: (f: FileChange) => void
  commit: CommitPick | null
}): React.JSX.Element {
  return (
    <>
      {nodes.map((node) =>
        node.kind === 'folder' ? (
          <FolderRow
            key={`d:${node.path}`}
            node={node}
            depth={depth}
            collapsed={collapsed}
            toggle={toggle}
            selectedPath={selectedPath}
            onSelect={onSelect}
            commit={commit}
          />
        ) : (
          <TreeFileRow
            key={(node as FileNode).file.path}
            f={node.file}
            depth={depth}
            active={selectedPath === (node as FileNode).file.path}
            onOpen={() => onSelect((node as FileNode).file)}
            commit={commit}
          />
        )
      )}
    </>
  )
}
