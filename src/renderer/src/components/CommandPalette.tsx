// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { useStore } from '../store'
import { shownStatuses } from '../store/session-status'
import { trace } from './lib/trace'
import { isComposing } from './lib/keyboard'
import { hereActions, moreActions, openActions } from './palette/commandRows'
import { fileRow, paletteProject, pastedRow, sessionSources, workspaceRows, type GitOf } from './palette/sources'
import { useGitFiles } from './lib/useGitFiles'
import { paletteGroups, SCOPES, type Lists, type Scope } from './palette/groups'
import { PaletteRow, ScopePills } from './palette/PaletteRow'
import type { Row } from './palette/commandRows'
import { escTailTakes } from './lib/overlay/escape'
import { useListCursor } from './lib/useListCursor'
import { PaletteIcon } from './palette/icons'
import { filesRoot } from '../store/files-root'
import { usage } from '../usage'
import type { UsageDimValue } from '@shared/protocol'

const log = trace('kbar')

const PICKS = [
  ['sess-', 'session'],
  ['file-', 'file'],
  ['ws-', 'workspace']
] as const
const pickOf = (id: string): UsageDimValue<'pick'> => PICKS.find(([prefix]) => id.startsWith(prefix))?.[1] ?? 'command'

export function CommandPalette(): React.JSX.Element | null {
  const open = useStore((s) => s.commandPalette)
  if (!open) return null
  return <Palette />
}

function useFoundFiles(query: string, scope: Scope): string[] {
  const root = useStore((s) => filesRoot(s, paletteProject(s)?.id))
  const [found, setFound] = useState<string[]>([])
  const q = query.trim().replace(/^\.\//, '')
  const wanted = !!root && !!q && (scope === 'files' || (scope === 'all' && q.length > 1))
  useEffect(() => {
    if (!wanted || !root) return setFound([])
    let cancelled = false
    window.api
      .filterRootFiles(root, q)
      .then((paths) => !cancelled && setFound(paths))
      .catch(() => !cancelled && setFound([]))
    return () => {
      cancelled = true
    }
  }, [root, q, wanted])
  return found
}

function useLists(found: string[], query: string, gitOf: GitOf): Lists {
  'use no memo'
  const deps = useStore(
    useShallow((s) => [s.sessions, s.projects, shownStatuses(s), s.tasks, s.unseen, s.offline, s.localStatusAt, s.workspaces,
      s.activeWorkspaceId, s.recentFiles, s.view, s.activeId, s.selectedProjectId, s.density, s.usage, s.changes])
  )
  return useMemo(() => {
    const s = useStore.getState()
    const project = paletteProject(s)
    const recentFiles = project ? (s.recentFiles[project.id] ?? []) : []
    const root = filesRoot(s, project?.id)
    const fileOf = (path: string, inProject = true): Row => fileRow(s, path, inProject ? root : undefined, gitOf)
    return {
      recentFiles: recentFiles.map((f) => fileOf(f.path)),
      found: found.map((p) => fileOf(p)),
      pasted: pastedRow(query.trim(), found, fileOf),
      here: hereActions(s),
      open: openActions(s),
      more: moreActions(s),
      ...sessionSources(s, Date.now()),
      workspaces: workspaceRows(s)
    }
  }, [found, query, gitOf, ...deps])
}

function Palette(): React.JSX.Element {
  const close = useStore((s) => s.closeCommandPalette)
  const scope = useStore((s) => s.paletteScope)
  const setScope = useStore((s) => s.setPaletteScope)
  const [query, setQuery] = useState('')
  const listRef = useRef<HTMLDivElement>(null)
  const lists = useLists(useFoundFiles(query, scope), query, useGitFiles())
  const groups = useMemo(() => paletteGroups(query.trim().toLowerCase(), scope, lists), [query, scope, lists])
  const hits = groups.flatMap((g) => g.hits)
  const cursor = useListCursor(hits.map((h) => h.row.id))
  const sel = cursor.index
  const selId = hits[sel]?.row.id

  useEffect(() => {
    log('open', { sessionId: useStore.getState().activeId })
  }, [])
  useEffect(() => {
    cursor.select(null)
    listRef.current?.scrollTo?.({ top: 0 })
  }, [query, scope])
  useEffect(() => {
    listRef.current?.querySelector('.k-row.sel')?.scrollIntoView({ block: 'nearest' })
  }, [selId, sel])

  const commit = (i: number): void => {
    const row = hits[i]?.row
    if (!row || row.held) return
    log('run', { id: row.id })
    if (row.scope) {
      setQuery('')
      return setScope(row.scope)
    }
    close()
    usage.count('command.ran', { pick: pickOf(row.id) })
    row.run()
  }
  const type = (v: string): void => {
    const sigil = scope === 'all' ? SCOPES.find((x) => x.sigil && v.startsWith(x.sigil)) : undefined
    if (sigil) setScope(sigil.id)
    setQuery(sigil ? v.slice(1) : v)
  }
  const cycle = (dir: 1 | -1): void => {
    const at = SCOPES.findIndex((x) => x.id === scope)
    setScope(SCOPES[(at + dir + SCOPES.length) % SCOPES.length]!.id)
  }
  const KEYS: Record<string, (e: React.KeyboardEvent) => void> = {
    ArrowDown: () => cursor.step(1),
    ArrowUp: () => cursor.step(-1),
    Enter: () => commit(sel),
    Escape: (e) => (scope !== 'all' ? setScope('all') : escTailTakes(e) || close()),
    Tab: (e) => cycle(e.shiftKey ? -1 : 1)
  }
  const onKeyDown = (e: React.KeyboardEvent): void => {
    if (isComposing(e)) return
    const run = KEYS[e.key]
    if (!run && !(e.key === 'Backspace' && !query && scope !== 'all')) return
    e.preventDefault()
    if (run) run(e)
    else setScope('all')
  }

  let n = 0
  const placeholder = SCOPES.find((x) => x.id === scope)!.placeholder
  return (
    <div className="kbar-overlay" onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <section className="kbar" role="dialog" aria-modal="true" aria-label="Commands">
        <div className="kb-field">
          <PaletteIcon name="search" />
          <input
            autoFocus
            className="kbar-input"
            type="text"
            autoComplete="off"
            spellCheck={false}
            placeholder={placeholder}
            role="combobox"
            aria-expanded
            aria-controls="kbar-list"
            aria-autocomplete="list"
            aria-activedescendant={hits.length ? `kb${sel}` : undefined}
            aria-label={placeholder.replace('…', '')}
            value={query}
            onChange={(e) => type(e.target.value)}
            onKeyDown={onKeyDown}
          />
          <ScopePills scope={scope} onPick={setScope} />
        </div>
        <div className="kbar-list" id="kbar-list" ref={listRef} role="listbox" aria-label="Results">
          {hits.length === 0 && <div className="k-none">No matches</div>}
          {groups.map((g) => (
            <Fragment key={g.label}>
              <div className="kb-group" role="presentation">
                {g.label}
              </div>
              {g.hits.map((h) => {
                const i = n++
                return <PaletteRow key={h.row.id} h={h} i={i} sel={i === sel} onPoint={() => cursor.select(h.row.id)} onRun={() => commit(i)} />
              })}
            </Fragment>
          ))}
        </div>
      </section>
    </div>
  )
}
