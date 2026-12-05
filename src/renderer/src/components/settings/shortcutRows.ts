// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { formatChord, type Chord, type KeyPlatform } from '@shared/shortcuts/chord'
import { SHORTCUTS, chordsFor, type ShortcutDef, type ShortcutGroup } from '@shared/shortcuts/registry'

const GROUP_TITLE: Record<ShortcutGroup, string> = {
  app: 'App',
  navigation: 'Navigation & sessions',
  thread: 'Thread & decision cards',
  composer: 'Composer',
  panels: 'Side panel',
  lists: 'Lists, menus & forms',
  viewers: 'Viewers & review',
  terminal: 'Terminal',
  browser: 'Browser',
  window: 'Window'
}

export interface ShortcutRow {
  id: string
  label: string
  keys: string[]
  hay: string
}

export interface ShortcutSection {
  group: ShortcutGroup
  title: string
  rows: ShortcutRow[]
}

const WORDS: Array<[RegExp, string]> = [
  [/⌘|\bcommand\b/g, ' cmd '],
  [/⌃|\bcontrol\b/g, ' ctrl '],
  [/⌥|\boption\b|\bopt\b/g, ' alt '],
  [/⇧/g, ' shift '],
  [/⏎|\breturn\b/g, ' enter '],
  [/\bescape\b/g, ' esc '],
  [/−/g, '-'],
  [/\+(?=.)/g, ' ']
]

export function searchText(s: string): string {
  let out = s.toLowerCase()
  for (const [re, to] of WORDS) out = out.replace(re, to)
  return out.replace(/\s+/g, ' ').trim()
}

function keysOf(def: ShortcutDef, p: KeyPlatform, show: (c: Chord) => string): string[] {
  const chords = chordsFor(def, p)
  if (chords.length) return [...new Set(chords.map(show))]
  return def.gesture ? [def.gesture[p]] : []
}

function haystack(def: ShortcutDef): string {
  const keys = (['mac', 'win'] as const).flatMap((p) => keysOf(def, p, (c) => formatChord(c, p)))
  return searchText([def.label, ...(def.synonyms ?? []), ...keys].join(' '))
}

export function shortcutSections(p: KeyPlatform, show: (c: Chord) => string): ShortcutSection[] {
  const groups = new Map<ShortcutGroup, ShortcutRow[]>()
  for (const def of SHORTCUTS) {
    const keys = keysOf(def, p, show)
    if (def.unlisted || !keys.length) continue
    const rows = groups.get(def.group) ?? []
    rows.push({ id: def.id, label: def.label, keys, hay: haystack(def) })
    groups.set(def.group, rows)
  }
  return [...groups].map(([group, rows]) => ({ group, title: GROUP_TITLE[group], rows }))
}
