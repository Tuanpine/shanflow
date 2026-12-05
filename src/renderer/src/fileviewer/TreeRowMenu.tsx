// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useState } from 'react'
import type { GitCommit } from '@shared/protocol'
import { copyText } from '../components/lib/clipboard'
import { trace } from '../components/lib/trace'
import { RailMenu, type MenuPos } from '../components/sidebar/RailMenu'
import {
  CompareGlyph,
  CopyGlyph,
  EditorGlyph,
  FolderGlyph,
  HistoryGlyph,
  IgnoreGlyph,
  OpenFileGlyph,
  TerminalGlyph
} from '../components/sidebar/menu-glyphs'
import { BranchPicker } from './BranchPicker'
import { CommitPicker, useFileCommits } from '../review/history/CommitPicker'

const log = trace('fileviewer')

export interface TreeMenuTarget {
  pos: MenuPos
  path: string
  kind: 'file' | 'dir'
  ignored?: boolean
}

export interface TreeMenuActs {
  git: boolean
  onOpen?: ((path: string) => void) | undefined
  onCompare?: ((path: string, branch: string) => void) | undefined
  onHistory?: ((path: string, commit: GitCommit) => void) | undefined
  onIgnore?: ((path: string) => void) | undefined
}

type Run = (action: string, go: () => void) => () => void

function rowPaths(menu: TreeMenuTarget, projectPath: string | undefined) {
  const { path, kind } = menu
  const parentRel = path.includes('/') ? path.slice(0, path.lastIndexOf('/')) : ''
  const dirRel = kind === 'dir' ? path : parentRel
  return {
    name: path.split('/').pop() ?? path,
    abs: projectPath ? `${projectPath}/${path}` : undefined,
    dirAbs: projectPath ? (dirRel ? `${projectPath}/${dirRel}` : projectPath) : undefined
  }
}

function OpenBand({ path, abs, onOpen, run }: { path: string; abs?: string | undefined; onOpen?: TreeMenuActs['onOpen']; run: Run }) {
  if (!onOpen) return null
  return (
    <>
      <button onClick={run('open', () => onOpen(path))}>
        <OpenFileGlyph /> Open
      </button>
      {abs && (
        <button onClick={run('editor', () => void window.api.openInEditor(abs))}>
          <EditorGlyph /> Open in editor
        </button>
      )}
      <div className="rail-div" />
    </>
  )
}

function GitBand({ onPick, onHistory }: { onPick?: (() => void) | undefined; onHistory?: (() => void) | undefined }) {
  if (!onPick && !onHistory) return null
  return (
    <>
      {onPick && (
        <button onClick={onPick}>
          <CompareGlyph /> Compare with branch…
        </button>
      )}
      {onHistory && (
        <button onClick={onHistory}>
          <HistoryGlyph /> Show history
        </button>
      )}
      <div className="rail-div" />
    </>
  )
}

function ReachBand({ menu, projectPath, run }: { menu: TreeMenuTarget; projectPath: string | undefined; run: Run }) {
  const { name, abs, dirAbs } = rowPaths(menu, projectPath)
  return (
    <>
      {abs && dirAbs && (
        <>
          <button onClick={run('finder', () => void window.api.showInFinder(abs))}>
            <FolderGlyph /> {window.api.platform === 'win32' ? 'Show in Explorer' : 'Show in Finder'}
          </button>
          <button onClick={run('terminal', () => void window.api.showInTerminal(dirAbs))}>
            <TerminalGlyph /> Open in Terminal
          </button>
          <button data-tip={abs} onClick={run('copy-path', () => copyText(abs))}>
            <CopyGlyph /> Copy path
          </button>
        </>
      )}
      <button data-tip={menu.path} onClick={run('copy-relative', () => copyText(menu.path))}>
        <CopyGlyph /> Copy relative path
      </button>
      <button onClick={run('copy-name', () => copyText(name))}>
        <CopyGlyph /> Copy {menu.kind === 'file' ? 'file' : 'folder'} name
      </button>
    </>
  )
}

function FileHistory({ abs, onPick }: { abs: string; onPick: (c: GitCommit) => void }): React.JSX.Element {
  const { page, more } = useFileCommits(abs)
  const name = abs.split('/').pop()
  return (
    <>
      <div className="cp-title">
        Commits to <b>{name}</b>
      </div>
      <CommitPicker
        page={page}
        empty={
          <>
            No commits touch <b>{name}</b> yet
          </>
        }
        onMore={more}
        onPick={onPick}
      />
    </>
  )
}

type Picking = 'branch' | 'history'

interface GitPicks {
  abs: string
  compare: TreeMenuActs['onCompare']
  history: TreeMenuActs['onHistory']
}

function gitPicks(acts: TreeMenuActs, file: boolean, abs: string | undefined): GitPicks | null {
  if (!acts.git || !file || !abs) return null
  return { abs, compare: acts.onCompare, history: acts.onHistory }
}

function PickerMenu({ picking, picks, path, pos, run, onClose }: { picking: Picking; picks: GitPicks; path: string; pos: MenuPos; run: Run; onClose: () => void }) {
  const { abs, compare, history } = picks
  if (picking === 'branch' && compare)
    return (
      <RailMenu pos={pos} onClose={onClose} className="ctx-menu in-file bp-menu">
        <BranchPicker path={abs} onPick={(branch) => run('compare', () => compare(path, branch))()} />
      </RailMenu>
    )
  if (picking === 'history' && history)
    return (
      <RailMenu pos={pos} onClose={onClose} className="ctx-menu in-file bp-menu cp-menu">
        <FileHistory abs={abs} onPick={(c) => run('history', () => history(path, c))()} />
      </RailMenu>
    )
  return null
}

function IgnoreBand({ menu, onIgnore, run }: { menu: TreeMenuTarget; onIgnore: TreeMenuActs['onIgnore']; run: Run }) {
  if (!onIgnore || menu.ignored) return null
  return (
    <>
      <div className="rail-div" />
      <button onClick={run('gitignore', () => onIgnore(menu.path))}>
        <IgnoreGlyph /> Add to .gitignore
      </button>
    </>
  )
}

export function TreeRowMenu({
  menu,
  projectPath,
  acts,
  onClose
}: {
  menu: TreeMenuTarget
  projectPath: string | undefined
  acts: TreeMenuActs
  onClose: () => void
}): React.JSX.Element {
  const { path, kind } = menu
  const [picking, setPicking] = useState<Picking | null>(null)
  const [pos, setPos] = useState(menu.pos)
  const { abs } = rowPaths(menu, projectPath)
  const file = kind === 'file'
  const run: Run = (action, go) => () => {
    log('file-tree-menu', { action, kind })
    go()
    onClose()
  }
  const picks = gitPicks(acts, file, abs)
  const swap = (to: Picking) => (): void => {
    log('file-tree-menu', { action: `${to}-pick`, kind })
    setPicking(to)
    setPos({ ...menu.pos, fromKeyboard: false })
  }
  const picker = picking && picks && <PickerMenu picking={picking} picks={picks} path={path} pos={pos} run={run} onClose={onClose} />
  if (picker) return picker
  return (
    <RailMenu pos={pos} onClose={onClose} className="ctx-menu in-file">
      {file && <OpenBand path={path} abs={abs} onOpen={acts.onOpen} run={run} />}
      {picks && <GitBand onPick={picks.compare && swap('branch')} onHistory={picks.history && swap('history')} />}
      <ReachBand menu={menu} projectPath={projectPath} run={run} />
      {acts.git && <IgnoreBand menu={menu} onIgnore={acts.onIgnore} run={run} />}
    </RailMenu>
  )
}

export function useRowMenu() {
  const [menu, setMenu] = useState<TreeMenuTarget | null>(null)
  const open = (row: HTMLElement | null, pos: MenuPos): boolean => {
    const path = row?.dataset['path'] ?? row?.dataset['dir']
    if (!row || path === undefined) return false
    setMenu({ pos, path, kind: row.classList.contains('ffile') ? 'file' : 'dir', ignored: row.classList.contains('ignored') })
    return true
  }
  const rowOf = (e: React.SyntheticEvent): HTMLElement | null => (e.target as Element).closest<HTMLElement>('.ffile, .dir-row')
  const onContextMenu = (e: React.MouseEvent): void => {
    if (open(rowOf(e), { x: e.clientX, y: e.clientY })) e.preventDefault()
  }
  const onMenuKey = (e: React.KeyboardEvent): boolean => {
    if (!((e.key === 'F10' && e.shiftKey) || e.key === 'ContextMenu')) return false
    const row = rowOf(e)
    const r = row?.getBoundingClientRect()
    if (r && open(row, { x: r.left + 24, y: r.bottom - 4, fromKeyboard: true })) e.preventDefault()
    return true
  }
  return { menu, close: () => setMenu(null), onContextMenu, onMenuKey }
}
