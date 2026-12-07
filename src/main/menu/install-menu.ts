// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { app, BrowserWindow, Menu } from 'electron'
import { CHANNELS } from '@shared/protocol'
import { keyPlatform } from '@shared/shortcuts/chord'
import { appMenuTemplate, type DevActions, type WindowKind } from './app-menu'
import { commandTarget } from './menu-target'
import { getMainWindow, runInMainWindow } from '../windows/main-window'
import { getFileViewerWindow } from '../windows/file-viewer-window'
import { getReviewWindow } from '../windows/review-window'


function kindOf(win: BrowserWindow | null): WindowKind {
  if (win && win === getFileViewerWindow()) return 'viewer'
  if (win && win === getReviewWindow()) return 'review'
  return 'main'
}

export function dispatchMenuCommand(id: string): void {
  const win = BrowserWindow.getFocusedWindow()
  const kind = kindOf(win)
  if (win && id === 'close' && kind === 'main' && win !== getMainWindow()) return win.close()
  if (win && kind !== 'main' && commandTarget(id, kind) === 'focused') {
    win.webContents.send(CHANNELS.menuCommand, id)
    return
  }
  runInMainWindow(id)
}

const focusedContents = (): Electron.WebContents | undefined => BrowserWindow.getFocusedWindow()?.webContents

const DEV: DevActions = {
  reload: () => focusedContents()?.reload(),
  forceReload: () => focusedContents()?.reloadIgnoringCache(),
  toggleDevTools: () => focusedContents()?.toggleDevTools()
}

let builtFor: WindowKind | undefined
let workspaces: () => ReadonlyArray<{ id: string; name: string }> = () => []
let checkForUpdates: (() => void) | undefined

function setMenuFor(kind: WindowKind): void {
  if (kind === builtFor) return
  builtFor = kind
  const template = appMenuTemplate({
    platform: keyPlatform(process.platform),
    focus: kind,
    run: dispatchMenuCommand,
    dev: app.isPackaged ? undefined : DEV,
    workspaces: workspaces(),
    openWorkspace: (id) => runInMainWindow('workspace.open', id),
    checkForUpdates
  })
  Menu.setApplicationMenu(Menu.buildFromTemplate(template))
}

export function refreshAppMenu(): void {
  if (builtFor === undefined) return
  const kind = builtFor
  builtFor = undefined
  setMenuFor(kind)
}

export function installAppMenu(list: typeof workspaces, checkUpdates?: () => void): void {
  workspaces = list
  checkForUpdates = checkUpdates
  setMenuFor('main')
  app.on('browser-window-focus', (_e, win) => setMenuFor(kindOf(win)))
  app.on('browser-window-created', (_e, win) =>
    win.on('closed', () => setMenuFor(kindOf(BrowserWindow.getFocusedWindow())))
  )
}
