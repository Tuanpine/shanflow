// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { RequestQuery } from '../../ports'
import { pageData } from '../cdp/page-reader'
import { browserError, clip } from '../errors'
import { parseUrl } from '../local-page'
import { capped, count, matchesAny, newest } from '../read-list'
import type { TrafficRow } from './network-log'

export interface TrafficPage {
  id: string
  url: string
}

const ROW_URL_CHARS = 200
const TYPES: Readonly<Record<string, string>> = {
  mainFrame: 'document',
  subFrame: 'frame',
  xhr: 'fetch',
  cspReport: 'csp report',
  webSocket: 'websocket'
}

export function formatRequests(
  rows: readonly TrafficRow[],
  q: RequestQuery,
  page: TrafficPage,
  usable: (url: string) => boolean
): string {
  if (q.requestId !== undefined) return pageData(page.url, requestDetail(rowById(rows, q.requestId), usable))
  const site = parseUrl(page.url)?.host || 'this page'
  if (rows.length === 0) return `No requests on ${site} so far.`
  const kept = rows.filter((r) => matchesAny(r.url, q.urlPattern)).map(rowLine)
  if (kept.length === 0) return `None of the ${count(rows.length, 'request')} on ${site} match.`
  const { shown, earlier } = newest(kept, q.limit)
  const that = q.urlPattern ? ' that match' : ''
  const head =
    earlier > 0
      ? `Requests on ${site}${that}, oldest first (${shown.length} of ${kept.length}; ${earlier} earlier not shown):`
      : `${count(shown.length, 'request')} on ${site}${that}, oldest first:`
  return pageData(page.url, [head, ...shown].join('\n'))
}

export function rowLine(row: TrafficRow): string {
  const outcome = 'error' in row.result ? `failed ${row.result.error}` : String(row.result.code)
  const where = clip(row.url.replace(/^https?:\/\//i, ''), ROW_URL_CHARS)
  return `${row.id} ${row.method} ${where} → ${outcome} (${TYPES[row.type] ?? row.type})`
}

function requestDetail(row: TrafficRow, usable: (url: string) => boolean): string {
  const head = rowLine(row)
  const site = row.url.replace(/^ws(s?):/i, 'http$1:')
  if (!usable(site)) return `${head}\ndetails hidden: ${parseUrl(row.url)?.hostname || 'its site'} isn't a site you may use`
  const lines = [head, `URL: ${row.url}`]
  if ('code' in row.result) {
    lines.push(`Status: ${row.result.line || row.result.code}`)
    lines.push(...(row.headers.length === 0 ? ['Response headers: none'] : ['Response headers:', ...row.headers.map(([n, v]) => `  ${n}: ${v}`)]))
  }
  return capped(lines.join('\n'))
}

function rowById(rows: readonly TrafficRow[], requestId: string): TrafficRow {
  const row = rows.find((r) => r.id === requestId.trim().toLowerCase())
  if (!row) throw browserError.requestNotFound(requestId)
  return row
}
