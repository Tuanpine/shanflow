// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AsideLookup } from '@shared/protocol'
import type { Aside } from '../../store/types'

export function fmtAsideCost(tokens: number): string {
  return `${Math.max(tokens / 1000, 0.1).toFixed(1)}k`
}

export function partialAnswer(partial: string | undefined): string {
  return partial?.trimStart().replace(/^(answer|explanation):\s*/i, '') ?? ''
}

export const oneLine = (text: string): string => text.replace(/\s+/g, ' ').trim()

export function liveVerb(lookups: AsideLookup[]): string | null {
  const on = lookups.findLast((l) => l.state === 'reading')
  if (!on) return null
  return on.kind === 'search' ? 'Searching the web' : `Reading ${on.label}`
}

export function asideName(aside: Aside): { lead?: string; text: string } {
  if (aside.scope.kind === 'explain') return { lead: 'Break down ·', text: oneLine(aside.scope.message.opening) }
  return { text: aside.exchanges[0]?.question ?? '' }
}

export function trailOf(lookups: AsideLookup[]): AsideLookup[] {
  const seen = new Set<string>()
  return lookups.filter((l) => {
    const key = `${l.kind}\n${l.label}\n${l.state}`
    if (l.state === 'reading' || l.state === 'asking' || seen.has(key)) return false
    seen.add(key)
    return true
  })
}

const NEEDS_LABEL = /^\s*\*\*(?:Action Required|Needs you)\*\*\s*$/im
const ANY_LABEL = /^\s*\*\*[^*\n]+\*\*\s*$/m
const LABEL_LINE = /^[ \t]*\*\*([^*\n]+)\*\*[ \t]*$/gm

export function labelHeads(text: string, opening = true): string {
  return text.replace(LABEL_LINE, (line: string, label: string, at: number) =>
    opening && !text.slice(0, at).trim() ? line : `###### ${label.trim()}`
  )
}

export function splitNeeds(text: string): [string, string, string] {
  const at = text.search(NEEDS_LABEL)
  if (at < 0) return [text, '', '']
  const head = text.slice(at).match(NEEDS_LABEL)![0].length
  const rest = text.slice(at + head)
  const next = rest.search(ANY_LABEL)
  const end = next < 0 ? text.length : at + head + next
  return [text.slice(0, at), text.slice(at, end), text.slice(end)]
}
