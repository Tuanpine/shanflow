// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type {
  BrowserAnnotateApi,
  BrowserFindStep,
  BrowserMenuApi,
  BrowserNavTarget,
  BrowserViewportPreset,
  BrowserWheel,
  BrowserWindowTarget,
  BrowserZoomStep
} from '@shared/protocol'
import type { BrowserAnnotator } from '../../ports'
import type { HandlerContext, HandlersFor } from '../handler-context'

type BrowserCommand =
  | 'browserList'
  | 'browserWindowPages'
  | 'browserFocusWindow'
  | 'browserOpenPage'
  | 'browserClosePage'
  | 'browserNavigate'
  | 'browserShown'
  | 'browserGuestAttached'
  | 'browserCursorArrived'
  | 'browserTakeOver'
  | 'browserSetViewport'
  | 'browserZoom'
  | 'browserSnapshot'
  | 'browserSavedSites'
  | 'browserForgetSite'
  | 'browserSetKeepCookies'
  | 'browserSetChrome'
  | 'browserClearData'
  | 'browserFind'
  | 'browserStopFind'
  | 'browserPrint'
  | 'browserHistory'
  | 'browserForgetHistory'
  | 'browserCancelDownload'
  | 'browserShowDownload'
  | 'browserAnnotate'
  | 'browserAnnotateProbe'
  | 'browserAnnotateWheel'
  | 'browserAnnotateBoxes'
  | 'browserPageScroll'
  | 'browserWatchScroll'

export function browserHandlers(ctx: HandlerContext): HandlersFor<BrowserCommand> {
  return {
    ...menuHandlers(ctx),
    ...annotateHandlers(ctx),
    browserList: () => {
      ctx.browser.annotate.reset()
      return ctx.browser.list()
    },
    browserWindowPages: (sessionId: string) => ctx.browser.window.hydrate(sessionId),
    browserFocusWindow: (sessionId: string, to: BrowserWindowTarget) => {
      const scope = { kind: 'session', sessionId } as const
      if (!ctx.toolWindows.raise('browser', scope)) return
      const push = to === 'address' ? ({ tool: 'browser', kind: 'address' } as const) : ({ tool: 'browser', kind: 'show', pageId: to.pageId } as const)
      ctx.toolWindows.pushTo('browser', scope, push)
    },
    browserOpenPage: (sessionId: string, address?: string) => ctx.browser.openPage(sessionId, address),
    browserClosePage: (pageId: string) => ctx.browser.closePage(pageId),
    browserNavigate: (pageId: string, to: BrowserNavTarget) => ctx.browser.navigate(pageId, to),
    browserShown: (pageId: string | null, sender?: Electron.WebContents) => shownIn(ctx, pageId, sender),
    browserGuestAttached: (pageId: string, webContentsId: number) => ctx.browser.guestAttached(pageId, webContentsId),
    browserCursorArrived: (seq: number) => ctx.browser.cursorArrived(seq),
    browserTakeOver: (pageId: string) => ctx.browser.takeOver(pageId),
    browserSetViewport: (pageId: string, preset: BrowserViewportPreset | null) => ctx.browser.setViewport(pageId, preset),
    browserZoom: (pageId: string, step: BrowserZoomStep) => ctx.browser.zoom(pageId, step),
    browserSnapshot: (pageId: string) => ctx.browser.snapshot(pageId),
    browserSavedSites: (projectId: string) => ctx.manager.projectAdmin.browserSavedSites(projectId),
    browserForgetSite: (projectId: string, host: string) => ctx.manager.projectAdmin.browserForgetSite(projectId, host),
    browserSetKeepCookies: (projectId: string, on: boolean) => ctx.manager.projectAdmin.browserSetKeepCookies(projectId, on),
    browserSetChrome: (projectId: string, on: boolean) => ctx.manager.projectAdmin.browserSetChrome(projectId, on),
    browserClearData: (projectId: string) => ctx.manager.projectAdmin.browserClearData(projectId)
  }
}

function menuHandlers(ctx: HandlerContext): HandlersFor<Extract<BrowserCommand, keyof BrowserMenuApi>> {
  return {
    browserFind: (pageId: string, text: string, step: BrowserFindStep) => ctx.browser.menu.find(pageId, text, step),
    browserStopFind: (pageId: string) => ctx.browser.menu.stopFind(pageId),
    browserPrint: (pageId: string) => ctx.browser.menu.print(pageId),
    browserHistory: (pageId: string) => ctx.browser.menu.history(pageId),
    browserForgetHistory: (pageId: string, url: string) => ctx.browser.menu.forgetHistory(pageId, url),
    browserCancelDownload: (id: string) => ctx.browser.menu.cancelDownload(id),
    browserShowDownload: (id: string) => ctx.browser.menu.showDownload(id)
  }
}

function annotateHandlers(ctx: HandlerContext): HandlersFor<Extract<BrowserCommand, keyof BrowserAnnotateApi>> {
  const annotate = (): BrowserAnnotator => ctx.browser.annotate
  return {
    browserAnnotate: (pageId: string, on: boolean) => {
      if (on) return annotate().start(pageId)
      annotate().stop(pageId)
      return null
    },
    browserAnnotateProbe: (pageId: string, x: number, y: number, detail?: boolean) => annotate().probe(pageId, x, y, detail === true),
    browserAnnotateWheel: (pageId: string, wheel: BrowserWheel) => annotate().wheel(pageId, wheel),
    browserAnnotateBoxes: (pageId: string, nodes: number[]) => annotate().boxes(pageId, nodes),
    browserPageScroll: (pageId: string) => annotate().scroll(pageId),
    browserWatchScroll: (pageId: string, on: boolean) => annotate().watchScroll(pageId, on)
  }
}

const watched = new WeakSet<Electron.WebContents>()

function shownIn(ctx: HandlerContext, pageId: string | null, sender?: Electron.WebContents): void {
  if (!sender) return ctx.browser.setShown(pageId)
  if (!watched.has(sender)) {
    watched.add(sender)
    sender.once('destroyed', () => ctx.browser.setShown(null, sender.id))
  }
  ctx.browser.setShown(pageId, sender.id)
}
