// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { fileHit, hit, type Hit } from './match'
import type { Row } from './commandRows'
import type { PaletteScope } from '../../store/slices/shell'

export type Scope = PaletteScope

export interface Group {
  label: string
  hits: Hit<Row>[]
}

export interface Lists {
  recentFiles: Row[]
  found: Row[]
  pasted: Row | null
  here: Row[]
  open: Row[]
  more: Row[]
  waiting: Row[]
  recent: Row[]
  workspaces: Row[]
}

export const SCOPES: readonly { id: Scope; name: string; placeholder: string; sigil?: string }[] = [
  { id: 'all', name: '', placeholder: 'Type a command, session, or file…' },
  { id: 'sessions', name: 'Sessions', placeholder: 'Find a session…', sigil: '#' },
  { id: 'actions', name: 'Actions', placeholder: 'Find an action…' },
  { id: 'files', name: 'Files', placeholder: 'Find a file…', sigil: '@' }
]

const SCOPE_LABEL = { actions: 'Actions', sessions: 'Sessions' } as const

const plain = (rows: Row[]): Hit<Row>[] => rows.map((row) => ({ row, s: 0 }))

export const FILES_SHOWN = 200

function ranked(rows: Row[], q: string, cap: number, how: (r: Row, q: string) => Hit<Row> | null = hit): Hit<Row>[] {
  const hits = rows.map((r) => how(r, q)).filter((h) => h !== null)
  return hits.sort((a, b) => b.s - a.s).slice(0, cap)
}

function resting(scope: Scope, l: Lists, actions: Row[], sessions: Row[]): Group[] {
  const groups =
    scope === 'all'
      ? [
          { label: 'Recent files', hits: plain(l.recentFiles.slice(0, 4)) },
          { label: 'Actions', hits: plain(l.open) },
          { label: 'Recent sessions', hits: plain([...l.waiting, ...l.recent.slice(0, 3)]) }
        ]
      : scope === 'files'
        ? [{ label: 'Recent files', hits: plain(l.recentFiles.slice(0, 8)) }]
        : [{ label: SCOPE_LABEL[scope], hits: plain({ actions, sessions }[scope]) }]
  return groups.filter((g) => g.hits.length)
}

export function paletteGroups(q: string, scope: Scope, l: Lists): Group[] {
  const all = scope === 'all'
  if (l.pasted && (all || scope === 'files')) return [{ label: 'Files', hits: plain([l.pasted]) }]
  const actions = [...l.here, ...l.open, ...l.more]
  const sessions = [...l.waiting, ...l.recent]
  if (!q) return resting(scope, l, actions, sessions)
  const cap = (n: number): number => (all ? n : Infinity)
  const groups: (Group & { scope: Scope })[] = [
    { label: 'Files', scope: 'files', hits: ranked(all && q.length < 2 ? [] : l.found, q, all ? 5 : FILES_SHOWN, fileHit) },
    { label: 'Actions', scope: 'actions', hits: ranked(actions, q, cap(8)) },
    { label: 'Sessions', scope: 'sessions', hits: ranked(sessions, q, cap(8)) },
    { label: 'Workspaces', scope: 'all', hits: ranked(l.workspaces, q, 8) }
  ]
  return groups
    .filter((g) => g.hits.length && (all || g.scope === scope))
    .sort((a, b) => b.hits[0]!.s - a.hits[0]!.s)
    .map(({ label, hits }) => ({ label, hits }))
}
