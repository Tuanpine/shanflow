// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { BROWSER_TOOL_PREFIX as PREFIX, CHROME_TOOL_PREFIX } from '@shared/tool-kind'

type Input = Record<string, unknown>

const MAX_TITLE = 60
const MAX_TYPED = 10

export function isBrowserTool(toolName: string): boolean {
  return toolName.startsWith(PREFIX)
}

export function isChromeTool(toolName: string): boolean {
  return toolName.startsWith(CHROME_TOOL_PREFIX)
}

const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : '')

const clip = (s: string, max: number): string => (s.length > max ? `${s.slice(0, max - 1)}…` : s)

function address(v: unknown): string {
  return str(v)
    .replace(/^(https?|file):\/\//, '')
    .replace(/^([^/]+)\/$/, '$1')
}

function target(i: Input): string {
  const ref = str(i.ref)
  if (ref) return ref
  const [x, y] = Array.isArray(i.coordinate) ? i.coordinate : []
  return typeof x === 'number' && typeof y === 'number' ? `(${Math.round(x)}, ${Math.round(y)})` : 'the page'
}

const COMPUTER: Record<string, (i: Input) => string> = {
  left_click: (i) => `click ${target(i)}`,
  right_click: (i) => `right-click ${target(i)}`,
  double_click: (i) => `double-click ${target(i)}`,
  triple_click: (i) => `triple-click ${target(i)}`,
  hover: (i) => `hover ${target(i)}`,
  left_click_drag: () => 'drag',
  type: (i) => `type "${clip(str(i.text), MAX_TYPED + 1)}"`,
  key: (i) => `press ${str(i.text)}`,
  scroll: (i) => `scroll ${str(i.scroll_direction) || 'down'}`,
  scroll_to: (i) => `scroll to ${str(i.ref)}`,
  wait: (i) => `wait ${typeof i.duration === 'number' ? i.duration : 0}s`,
  screenshot: () => 'screenshot',
  zoom: () => 'zoom'
}

function requestsRow(i: Input): string {
  if (str(i.requestId)) return `read request ${str(i.requestId)}`
  return str(i.urlPattern) ? `read requests to "${str(i.urlPattern)}"` : 'read network requests'
}

function uploadRow(paths: unknown): string {
  const files = Array.isArray(paths) ? paths.map(str) : []
  if (files.length !== 1) return `upload ${files.length} files`
  return `upload ${files[0]!.split(/[\\/]/).pop()}`.slice(0, 60)
}

function resizeRow(i: Input): string {
  if (typeof i.width !== 'number') return `resize to ${str(i.preset) || 'fit'}`
  return typeof i.height === 'number' ? `resize to ${i.width}×${i.height}` : `resize to ${i.width} wide`
}

const ROWS: Record<string, (i: Input) => string> = {
  preview_start: (i) => `open ${address(i.url)}`,
  navigate: (i) => (i.url === 'back' || i.url === 'forward' ? i.url : `go to ${address(i.url)}`),
  computer: (i) => COMPUTER[str(i.action)]?.(i) ?? 'use the page',
  read_page: () => 'read the page',
  find: (i) => `find "${str(i.query)}"`,
  get_page_text: () => 'read the page text',
  form_input: (i) => `fill ${str(i.ref)}`,
  file_upload: (i) => uploadRow(i.paths),
  tabs_context: () => 'list pages',
  tabs_create: (i) => (str(i.url) ? `open ${address(i.url)}` : 'open a new page'),
  tabs_select: (i) => `switch to ${str(i.tabId)}`,
  tabs_close: (i) => `close ${str(i.tabId)}`,
  read_console_messages: (i) => (i.onlyErrors === true ? 'read console errors' : 'read the console'),
  read_network_requests: requestsRow,
  resize_window: resizeRow,
  javascript_tool: () => 'run a script'
}

const pickBrowser = (): string => 'pick a browser'

const CHROME_ROWS: Record<string, (i: Input) => string> = {
  browser_batch: (i) => {
    const n = Array.isArray(i.actions) ? i.actions.length : 0
    return `${n} step${n === 1 ? '' : 's'}`
  },
  gif_creator: () => 'record a GIF',
  upload_image: () => 'upload a file',
  switch_browser: pickBrowser,
  list_connected_browsers: pickBrowser,
  select_browser: pickBrowser
}

export function browserSubtitle(toolName: string, input: Input): string | undefined {
  const chrome = isChromeTool(toolName)
  if (!chrome && !isBrowserTool(toolName)) return undefined
  const name = toolName.slice(chrome ? CHROME_TOOL_PREFIX.length : PREFIX.length).replace(/_mcp$/, '')
  const row = ROWS[name] ?? (chrome ? CHROME_ROWS[name] : undefined)
  return row && clip(row(input), MAX_TITLE)
}
