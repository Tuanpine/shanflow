// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { app, BrowserWindow, dialog, type Certificate, type MessageBoxSyncOptions, type WebContents } from 'electron'
import type { GuestInput, GuestUnload } from '../guest-driver'
import type { GuestEvent } from '../guest-events'
import { isQuitChord } from '../../windows/accel'
import { routeKey, takesOver, type KeyRoute } from '../guest-keys'

export interface GuestSink {
  allows(guest: WebContents, url: string): boolean
  event(guest: WebContents, ev: GuestEvent): void
  refused(guest: WebContents, url: string): void
  popup(guest: WebContents, url: string): void
  unload(guest: WebContents): GuestUnload
  synthetic(guest: WebContents, input: GuestInput): boolean
  userInput(guest: WebContents): void
  command(guest: WebContents, route: Exclude<KeyRoute, 'page'>): void
  gone(guest: WebContents): void
  annotating(guest: WebContents): boolean
  spaceUp(guest: WebContents): void
}

const LEAVE_BOX: MessageBoxSyncOptions = {
  type: 'question',
  buttons: ['Leave', 'Stay'],
  defaultId: 0,
  cancelId: 1,
  message: 'Leave this page?',
  detail: 'Changes you made may not be saved.'
}

export function wireGuest(guest: WebContents, sink: GuestSink): void {
  guest.setWindowOpenHandler(({ url }) => {
    sink.popup(guest, url)
    return { action: 'deny' }
  })
  guest.on('select-client-certificate', (e, _url, _list, callback) => {
    e.preventDefault()
    const withoutCertificate = callback as (certificate?: Certificate) => void
    withoutCertificate()
  })
  guest.on('will-prevent-unload', (e) => {
    if (leaves(guest, sink.unload(guest))) e.preventDefault()
  })
  guest.on('will-frame-navigate', (e) => {
    if (e.isMainFrame && !sink.allows(guest, e.url)) veto(e, () => sink.refused(guest, e.url))
  })
  guest.on('will-redirect', (e) => {
    if (e.isMainFrame && !sink.allows(guest, e.url)) veto(e, () => sink.refused(guest, e.url))
  })
  wirePageState(guest, sink)
  wireInput(guest, sink)
  guest.once('destroyed', () => sink.gone(guest))
}

function veto(e: { preventDefault(): void }, report: () => void): void {
  e.preventDefault()
  report()
}

function leaves(guest: WebContents, unload: GuestUnload): boolean {
  if (unload !== 'ask') return unload === 'leave'
  const host = guest.hostWebContents
  const win = host && !host.isDestroyed() ? BrowserWindow.fromWebContents(host) : null
  return !win || dialog.showMessageBoxSync(win, LEAVE_BOX) === 0
}

function wirePageState(guest: WebContents, sink: GuestSink): void {
  const history = (): { back: boolean; fwd: boolean } => ({
    back: guest.navigationHistory.canGoBack(),
    fwd: guest.navigationHistory.canGoForward()
  })
  guest.on('did-navigate', (_e, url) => {
    dropStartingBlank(guest)
    sink.event(guest, { kind: 'navigated', url, ...history() })
    sink.event(guest, { kind: 'zoom', zoom: guest.getZoomFactor() })
  })
  guest.on('did-navigate-in-page', (_e, url, isMainFrame) => {
    if (isMainFrame) sink.event(guest, { kind: 'navigated', url, inPage: true, ...history() })
  })
  guest.on('page-title-updated', (_e, title) => sink.event(guest, { kind: 'title', title }))
  guest.on('did-start-loading', () => sink.event(guest, { kind: 'loading', loading: true }))
  guest.on('did-stop-loading', () => sink.event(guest, { kind: 'loading', loading: false }))
  guest.on('did-fail-load', (...[, code, reason, url, isMainFrame]) => {
    if (isMainFrame) sink.event(guest, { kind: 'failed', url, code, reason })
  })
  guest.on('render-process-gone', (_e, details) =>
    sink.event(guest, { kind: 'failed', url: guest.getURL(), code: 0, reason: `the page's process ended (${details.reason})` })
  )
}

function dropStartingBlank(guest: WebContents): void {
  const history = guest.navigationHistory
  if (history.getActiveIndex() > 0 && history.getEntryAtIndex(0)?.url === 'about:blank') history.removeEntryAtIndex(0)
}

function wireInput(guest: WebContents, sink: GuestSink): void {
  guest.on('before-mouse-event', (_e, mouse) => {
    if (mouse.type === 'mouseDown' && !sink.synthetic(guest, 'mouse')) sink.userInput(guest)
  })
  guest.on('before-input-event', (e, input) => {
    if (input.code === 'Space' && sink.annotating(guest)) {
      e.preventDefault()
      if (input.type === 'keyUp') sink.spaceUp(guest)
      return
    }
    if (input.type !== 'keyDown') return
    const route = routeKey(input, process.platform)
    if (sink.synthetic(guest, 'keys')) {
      if (route !== 'page') e.preventDefault()
      return
    }
    if (isQuitChord(input)) {
      e.preventDefault()
      app.quit()
      return
    }
    if (route === 'page') {
      if (takesOver(input, process.platform)) sink.userInput(guest)
      return
    }
    e.preventDefault()
    sink.command(guest, route)
  })
}
