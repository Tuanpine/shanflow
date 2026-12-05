// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentPage, AgentPageSet } from '../../ports'
import { clip } from '../errors'
import { parseUrl } from '../local-page'

const TITLE_CHARS = 80
const URL_CHARS = 200

export function titled(page: AgentPage): string {
  return page.title ? `${page.id} "${clip(page.title, TITLE_CHARS)}"` : page.id
}

export function notAllowedYet(page: AgentPage): string | undefined {
  return page.outside === undefined ? undefined : `${parseUrl(page.url)?.origin ?? page.outside} (not allowed yet)`
}

function pageLine(page: AgentPage): string {
  const hidden = notAllowedYet(page)
  if (hidden !== undefined) return `${page.id} ${hidden}`
  return `${titled(page)} ${page.url ? clip(page.url, URL_CHARS) : '(blank)'}`
}

export function tabContext(set: AgentPageSet): string {
  if (!set.current && set.others.length === 0) return 'Tab Context:\n- No pages are open.'
  const lines = ['Tab Context:', `- Current page: ${set.current ? pageLine(set.current) : 'none'}`]
  if (set.others.length > 0) lines.push(`- Other pages: ${set.others.map(pageLine).join(', ')}`)
  return lines.join('\n')
}

export function withFooter(text: string, footer: string): string {
  return text ? `${text}\n\n${footer}` : footer
}
