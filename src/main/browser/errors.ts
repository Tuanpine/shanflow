// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { BROWSER_PAGE_LIMIT } from '@shared/protocol'
import { isLoopbackHost, parseUrl } from './local-page'

export type BrowserErrorClass =
  | 'unsupported_address'
  | 'needs_access'
  | 'user_declined'
  | 'user_took_control'
  | 'needs_screenshot'
  | 'tab_gone'
  | 'no_page'
  | 'too_many_pages'
  | 'ref_not_found'
  | 'request_not_found'
  | 'cdp_timeout'
  | 'unreachable'
  | 'plan_mode'
  | 'browser_unavailable'
  | 'no_turn'
  | 'stopped'
  | 'capture_failed'
  | 'bad_input'
  | 'script_local_only'
  | 'script_declined'
  | 'upload_declined'
  | 'script_error'
  | 'script_timeout'
  | 'script_interrupted'

export class BrowserToolError extends Error {
  public constructor(
    public readonly errorClass: BrowserErrorClass,
    text: string
  ) {
    super(text)
    this.name = 'BrowserToolError'
  }
}

const fail = (errorClass: BrowserErrorClass, text: string): BrowserToolError => new BrowserToolError(errorClass, text)

const AGENT_URL_CHARS = 200
const PAGE_PATH_CHARS = 120
const DIALOG_CHARS = 200
const REQUEST_ID_CHARS = 40
const SCRIPT_ERROR_CHARS = 500

export function clip(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max)}…` : text
}

export function clipPageUrl(url: string): string {
  const u = parseUrl(url)
  if (!u) return clip(url.split(/[?#]/)[0] ?? '', PAGE_PATH_CHARS)
  const path = clip(u.pathname, PAGE_PATH_CHARS)
  return u.host === '' ? `${u.protocol}${path}` : `${u.protocol}//${u.host}${path}`
}

const siteOf = (url: string): string => parseUrl(url)?.hostname || 'that site'

export const browserNote = {
  blocked: (pageId: string, url: string) =>
    `Note: ${pageId} tried to go to ${clipPageUrl(url)} (an address from the page); it wasn't opened, because you haven't been allowed to use ${siteOf(url)}. If your task needs that site, navigate there and the user will be asked.`,
  popup: (pageId: string, url: string) =>
    `Note: ${pageId} tried to open a new page at ${clipPageUrl(url)} (an address from the page); it wasn't opened. If your task needs it, open it with tabs_create.`,
  dialog: (pageId: string, type: string, message: string) => {
    const said = message ? `, "${clip(message, DIALOG_CHARS)}"` : ''
    const what = type === 'beforeunload' ? '"Leave this page?" dialog' : type
    return `Note: ${pageId} showed a ${what}${said}; it was dismissed. If the step needs it, ask the user to do it in the page.`
  }
}

export const browserError = {
  unsupportedAddress: (url: string) =>
    fail(
      'unsupported_address',
      `The browser opens http(s) addresses and files inside this project; ${clip(url, AGENT_URL_CHARS)} is neither. Don't try another way to open it.`
    ),
  needsAccess: (url: string) =>
    fail(
      'needs_access',
      `The page tried to go to ${clipPageUrl(url)} (an address from the page), but you haven't been allowed to use ${siteOf(url)}. If your task needs that site, navigate there and the user will be asked.`
    ),
  userDeclined: (host: string) =>
    fail('user_declined', `The user didn't allow ${host}. Don't retry it or reach it another way; ask the user what they'd like to do.`),
  userTookControl: (pageId: string) =>
    fail('user_took_control', `The user took over page ${pageId}. Don't use it again this turn; ask the user what they'd like to do.`),
  needsScreenshot: () =>
    fail(
      'needs_screenshot',
      'The page changed since your last screenshot (it navigated, scrolled or resized). Take a screenshot and use coordinates from it, or use a ref from read_page.'
    ),
  tabGone: (pageId: string) =>
    fail('tab_gone', `There is no page ${pageId} in this conversation. Call tabs_context to see the open pages.`),
  noPage: () => fail('no_page', 'No page is open. Open one with preview_start.'),
  tooManyPages: () =>
    fail(
      'too_many_pages',
      `${BROWSER_PAGE_LIMIT} pages are open, the most a conversation can have. Close one with tabs_close, or reuse one with navigate.`
    ),
  refNotFound: (ref: string) => fail('ref_not_found', `${ref} is not on the page any more. Call read_page or find again.`),
  requestNotFound: (id: string) =>
    fail(
      'request_not_found',
      `There is no request ${clip(id, REQUEST_ID_CHARS)} in this page's list. Call read_network_requests without requestId to see it.`
    ),
  cdpTimeout: () => fail('cdp_timeout', "The page didn't respond within 30 seconds."),
  unreachable: (url: string, reason: string) => {
    const u = parseUrl(url)
    const devServer = u !== null && isLoopbackHost(u.hostname) ? ' Is its dev server running?' : ''
    return fail('unreachable', `Nothing is answering at ${u?.host || url} (${reason}).${devServer}`)
  },
  planMode: () =>
    fail(
      'plan_mode',
      "Plan mode is on, so the browser can look but not act: screenshots, reading, finding, scrolling, resizing and opening pages work; clicking, typing, filling forms and running scripts don't."
    ),
  scriptLocalOnly: (origin: string | undefined) =>
    fail(
      'script_local_only',
      origin === undefined
        ? 'The page loaded another document before the script ran, so nothing ran. Scripts run only on local pages; check the page with tabs_context.'
        : `Scripts run only on local pages; ${clip(origin, AGENT_URL_CHARS)} is not one. Read it with read_page or get_page_text instead.`
    ),
  uploadDeclined: () =>
    fail(
      'upload_declined',
      "The user didn't allow this upload. Don't retry it or reach the same result another way; ask the user what they'd like to do."
    ),
  scriptDeclined: () =>
    fail(
      'script_declined',
      "The user didn't allow this script. Don't retry it or reach the same result another way; ask the user what they'd like to do."
    ),
  scriptError: (message: string) => fail('script_error', `The script threw: ${clip(message, SCRIPT_ERROR_CHARS)}`),
  scriptTimeout: () => fail('script_timeout', "The script didn't finish within 25 seconds and was stopped."),
  scriptInterrupted: () =>
    fail(
      'script_interrupted',
      'The page loaded another document or closed while the script ran, so it may have partly run. Check the page with tabs_context before running it again.'
    ),
  browserUnavailable: () => fail('browser_unavailable', "The browser isn't available right now: the app window is closed."),
  noTurn: () => fail('no_turn', 'The browser can only be used while a turn is running.'),
  stopped: () => fail('stopped', 'Stopped.'),
  captureFailed: () => fail('capture_failed', "The page couldn't be captured (is the app window minimized?)."),
  badInput: (text: string) => fail('bad_input', text)
}
