// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { BrowserHistoryEntry } from '@shared/protocol'
import { addressText } from './address'

export interface VisitedPage {
  url: string
  title: string
  visits: number
  at: number
}

export type SuggestRow = { kind: 'typed' } | { kind: 'page'; page: VisitedPage }

export interface Suggestions {
  rows: SuggestRow[]
  completion: string | null
}

const PAGES = 5
const SCHEME = /^[a-z][a-z0-9+.-]*:\/\//i
const SEARCH = 'https://www.google.com/search?q='
const REDACTED = '…'
const PATH = /^(~?\/|\.\.?\/|[A-Za-z]:[\\/])/

export function pagesOf(history: readonly BrowserHistoryEntry[]): VisitedPage[] {
  const byUrl = new Map<string, VisitedPage>()
  for (const { url, title, at } of history) {
    const page = byUrl.get(url)
    if (!page) byUrl.set(url, { url, title, visits: 1, at })
    else {
      page.visits++
      page.title ||= title
    }
  }
  return [...byUrl.values()]
}

export function suggest(typed: string, pages: readonly VisitedPage[], complete: boolean): Suggestions {
  const q = typed.toLowerCase()
  const withScheme = SCHEME.test(typed)
  const address = (p: VisitedPage): string => (withScheme ? fullAddress(p.url) : addressText(p.url))
  const matches = pages
    .filter((p) => p.title.toLowerCase().includes(q) || address(p).toLowerCase().includes(q))
    .sort((a, b) => b.visits - a.visits || b.at - a.at)
    .slice(0, PAGES)
  const completes = (p: VisitedPage): boolean => !p.url.includes(REDACTED) && address(p).toLowerCase().startsWith(q)
  const lead = complete ? matches.find(completes) : undefined
  const rest = matches.filter((p) => p !== lead).map((page): SuggestRow => ({ kind: 'page', page }))
  if (!lead) return { rows: [{ kind: 'typed' }, ...rest], completion: null }
  const completion = typed + address(lead).slice(typed.length)
  return { rows: [{ kind: 'page', page: lead }, { kind: 'typed' }, ...rest], completion }
}

export function looksLikeAddress(text: string): boolean {
  return PATH.test(text) || SCHEME.test(text) || (!/\s/.test(text) && /^localhost|[.:/]/i.test(text))
}

export function typedTarget(text: string): string {
  return looksLikeAddress(text) ? text : SEARCH + encodeURIComponent(text)
}

export function highlight(text: string, q: string): [string, string, string] {
  const i = q ? text.toLowerCase().indexOf(q.toLowerCase()) : -1
  if (i < 0) return [text, '', '']
  return [text.slice(0, i), text.slice(i, i + q.length), text.slice(i + q.length)]
}

function fullAddress(url: string): string {
  return `${url.slice(0, url.indexOf('//') + 2)}${addressText(url)}`
}
