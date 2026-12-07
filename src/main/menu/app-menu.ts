// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { MenuItemConstructorOptions } from 'electron'
import { toAccelerator, type Chord, type KeyPlatform } from '@shared/shortcuts/chord'
import { chordsFor, shortcut, type ShortcutDef } from '@shared/shortcuts/registry'

export type WindowKind = 'main' | 'viewer' | 'review'

export interface DevActions {
  reload(): void
  forceReload(): void
  toggleDevTools(): void
}

export interface AppMenuSpec {
  platform: KeyPlatform
  focus: WindowKind
  run(id: string): void
  dev?: DevActions | undefined
  workspaces?: ReadonlyArray<{ id: string; name: string }> | undefined
  openWorkspace?(id: string): void
  checkForUpdates?: (() => void) | undefined
}

type Item = MenuItemConstructorOptions
const SEP: Item = { type: 'separator' }

export const MENU_LAYOUT = {
  file: ['newSession', 'addProject', 'attach', '-', 'close', 'closeWindow'],
  find: ['find', 'findNext', 'findPrev', '-', 'searchAll'],
  view: [
    'palette',
    'findAction',
    '-',
    'sidebar',
    'sidePanel',
    '-',
    'rail.details',
    'rail.browser',
    'rail.files',
    'rail.changes',
    'rail.terminal',
    'rail.tasks',
    'workflow',
    'asides',
    '-',
    'zoomIn',
    'zoomOut',
    'zoomReset',
    '-',
    'fullScreen'
  ],
  session: ['stop', 'push', '-', 'mode', 'model', 'effort', '-', 'rename', 'archive'],
  go: [
    'browserBack',
    'browserForward',
    '-',
    'session.prev',
    'session.next',
    'recent',
    'session.last',
    'waiting',
    '-',
    'goToSession',
    'quickOpen',
    'jumpPrompt',
    'revealSession',
    'region.next',
    '-',
    'messages',
    'scheduled',
    'insights'
  ],
  window: ['tab.prev', 'tab.next'],
  help: ['shortcuts']
} as const

const ROLE: Readonly<Record<string, Item['role']>> = { quit: 'quit', fullScreen: 'togglefullscreen', closeWindow: 'close' }
const MAC_ONLY = new Set(['closeWindow'])
const TAB_ITEMS = new Set<string>(MENU_LAYOUT.window)
const TAB_CHORDS = new Set(['browserBack', 'browserForward', 'recent', 'session.last'])

export function withAccessKey(label: string, key: string | undefined): string {
  if (!key) return label
  const at = label.indexOf(key.toUpperCase())
  const i = at >= 0 ? at : label.toLowerCase().indexOf(key.toLowerCase())
  return i < 0 ? label : `${label.slice(0, i)}&${label.slice(i)}`
}

function hasAccelerator(id: string, s: AppMenuSpec): boolean {
  if (TAB_ITEMS.has(id)) return s.focus === 'viewer'
  return !(s.focus === 'viewer' && TAB_CHORDS.has(id))
}

function label(def: ShortcutDef, s: AppMenuSpec): string {
  if (s.platform === 'mac') return def.label
  return withAccessKey(def.id === 'quit' ? 'Exit' : def.label, def.menu?.accessKey)
}

function registryItem(id: string, s: AppMenuSpec): Item {
  const def = shortcut(id)!
  const chord = hasAccelerator(id, s) ? chordsFor(def, s.platform)[0] : undefined
  const role = ROLE[id]
  return {
    id,
    label: label(def, s),
    ...(chord ? { accelerator: toAccelerator(chord, s.platform) } : {}),
    ...(role ? { role } : { click: () => s.run(id) })
  }
}

function shown(id: string, s: AppMenuSpec): boolean {
  if (TAB_ITEMS.has(id)) return s.focus === 'viewer'
  return s.platform === 'mac' || !MAC_ONLY.has(id)
}

function items(ids: readonly string[], s: AppMenuSpec): Item[] {
  const out = ids.filter((id) => id === '-' || shown(id, s)).map((id) => (id === '-' ? SEP : registryItem(id, s)))
  return out.filter((it, i) => it !== SEP || (i > 0 && i < out.length - 1 && out[i - 1] !== SEP))
}

const menu = (name: string, s: AppMenuSpec, submenu: Item[]): Item => ({
  label: s.platform === 'win' ? `&${name}` : name,
  submenu
})

function updatesItem(s: AppMenuSpec): Item[] {
  const check = s.checkForUpdates
  return check ? [{ id: 'checkForUpdates', label: winLabel(s, 'Check for Updates…', 'Check for &Updates…'), click: () => check() }] : []
}

function appMenu(s: AppMenuSpec): Item {
  return {
    label: 'ShanFlow',
    submenu: [
      { role: 'about' },
      SEP,
      registryItem('settings', s),
      ...updatesItem(s),
      SEP,
      { role: 'services' },
      SEP,
      { role: 'hide' },
      { role: 'hideOthers' },
      { role: 'unhide' },
      SEP,
      { id: 'quit', role: 'quit' }
    ]
  }
}

function fileMenu(s: AppMenuSpec): Item {
  const own = items(MENU_LAYOUT.file, s)
  const win = s.platform === 'win' ? [SEP, registryItem('settings', s), SEP, registryItem('quit', s)] : []
  return menu('File', s, [...own, ...win])
}

const winLabel = (s: AppMenuSpec, mac: string, win: string): string => (s.platform === 'win' ? win : mac)

function editMenu(s: AppMenuSpec): Item {
  const l = (mac: string, win: string): string => winLabel(s, mac, win)
  return menu('Edit', s, [
    { role: 'undo', label: l('Undo', '&Undo') },
    { role: 'redo', label: l('Redo', '&Redo') },
    SEP,
    { role: 'cut', label: l('Cut', 'Cu&t') },
    { role: 'copy', label: l('Copy', '&Copy') },
    { role: 'paste', label: l('Paste', '&Paste') },
    ...(s.platform === 'mac' ? [{ role: 'pasteAndMatchStyle' } as Item] : []),
    { role: 'selectAll', label: l('Select All', 'Select &All') },
    SEP,
    { label: l('Find', '&Find'), submenu: items(MENU_LAYOUT.find, s) }
  ])
}

function windowMenu(s: AppMenuSpec): Item {
  const tabs = items(MENU_LAYOUT.window, s)
  const tabGroup = tabs.length ? [SEP, ...tabs] : []
  if (s.platform === 'win') {
    return menu('Window', s, [{ label: '&Minimize', click: (_i, w) => w?.minimize() }, ...tabGroup])
  }
  const minimize = toAccelerator(chordsFor(shortcut('minimize')!, 'mac')[0]!, 'mac')
  return menu('Window', s, [{ role: 'minimize', accelerator: minimize }, { role: 'zoom' }, ...tabGroup, SEP, { role: 'front' }])
}

function developerMenu(s: AppMenuSpec, dev: DevActions): Item {
  const devTools = chordsFor(shortcut('devTools')!, s.platform)[0]!
  return menu('Developer', s, [
    { label: winLabel(s, 'Reload', '&Reload'), click: () => dev.reload() },
    { label: winLabel(s, 'Force Reload', '&Force Reload'), click: () => dev.forceReload() },
    SEP,
    {
      label: winLabel(s, 'Toggle Developer Tools', 'Toggle &Developer Tools'),
      accelerator: toAccelerator(devTools, s.platform),
      click: () => dev.toggleDevTools()
    }
  ])
}

function workspaceLabel(name: string, i: number, s: AppMenuSpec): string {
  if (s.platform === 'mac') return name
  const own = name.replace(/&/g, '&&')
  return i < 9 ? `&${i + 1} ${own}` : own
}

function workspaceMenu(s: AppMenuSpec): Item {
  const list = s.workspaces ?? []
  const each: Item[] =
    list.length < 2 ? [] : [SEP, ...list.map((w, i) => ({ label: workspaceLabel(w.name, i, s), click: () => s.openWorkspace?.(w.id) }))]
  return { label: winLabel(s, 'Workspace', 'Wor&kspace'), submenu: [...items(['workspace.prev', 'workspace.next'], s), ...each] }
}

export function appMenuTemplate(s: AppMenuSpec): Item[] {
  return [
    ...(s.platform === 'mac' ? [appMenu(s)] : []),
    fileMenu(s),
    editMenu(s),
    menu('View', s, items(MENU_LAYOUT.view, s)),
    menu('Session', s, items(MENU_LAYOUT.session, s)),
    menu('Go', s, [...items(MENU_LAYOUT.go, s), SEP, workspaceMenu(s)]),
    windowMenu(s),
    ...(s.dev ? [developerMenu(s, s.dev)] : []),
    menu('Help', s, [...items(MENU_LAYOUT.help, s), ...(s.platform === 'win' && s.checkForUpdates ? [SEP, ...updatesItem(s)] : [])])
  ]
}
