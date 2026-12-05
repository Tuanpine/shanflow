// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { BridgeFn, BrowserAnnotateApi, BrowserApi, BrowserMenuApi } from '@shared/protocol'
import { command } from './command'

export const browserCommands: { [K in keyof BrowserApi]: BridgeFn<K> } = {
  browserList: command('browserList'),
  browserWindowPages: command('browserWindowPages'),
  browserFocusWindow: command('browserFocusWindow'),
  browserOpenPage: command('browserOpenPage'),
  browserClosePage: command('browserClosePage'),
  browserNavigate: command('browserNavigate'),
  browserShown: command('browserShown'),
  browserGuestAttached: command('browserGuestAttached'),
  browserCursorArrived: command('browserCursorArrived'),
  browserTakeOver: command('browserTakeOver'),
  browserSetViewport: command('browserSetViewport'),
  browserZoom: command('browserZoom'),
  browserSnapshot: command('browserSnapshot'),
  browserSavedSites: command('browserSavedSites'),
  browserForgetSite: command('browserForgetSite'),
  browserSetKeepCookies: command('browserSetKeepCookies'),
  browserSetChrome: command('browserSetChrome'),
  browserClearData: command('browserClearData')
}

export const browserMenuCommands: { [K in keyof BrowserMenuApi]: BridgeFn<K> } = {
  browserFind: command('browserFind'),
  browserStopFind: command('browserStopFind'),
  browserPrint: command('browserPrint'),
  browserHistory: command('browserHistory'),
  browserForgetHistory: command('browserForgetHistory'),
  browserCancelDownload: command('browserCancelDownload'),
  browserShowDownload: command('browserShowDownload')
}

export const browserAnnotateCommands: { [K in keyof BrowserAnnotateApi]: BridgeFn<K> } = {
  browserAnnotate: command('browserAnnotate'),
  browserAnnotateProbe: command('browserAnnotateProbe'),
  browserAnnotateWheel: command('browserAnnotateWheel'),
  browserAnnotateBoxes: command('browserAnnotateBoxes'),
  browserPageScroll: command('browserPageScroll'),
  browserWatchScroll: command('browserWatchScroll')
}

export const allBrowserCommands = { ...browserCommands, ...browserMenuCommands, ...browserAnnotateCommands }
