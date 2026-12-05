// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { clip } from './errors'

const LIST_CHARS = 19_500

export interface Newest {
  shown: string[]
  earlier: number
}

export function matchesAny(text: string, pattern: string | undefined): boolean {
  const alternatives = (pattern ?? '').toLowerCase().split('|').filter((a) => a !== '')
  const haystack = text.toLowerCase()
  return alternatives.length === 0 || alternatives.some((a) => haystack.includes(a))
}

export function newest(items: readonly string[], limit: number): Newest {
  const shown: string[] = []
  let size = 0
  for (const item of items.slice(Math.max(0, items.length - limit)).reverse()) {
    size += item.length + 1
    if (size > LIST_CHARS && shown.length > 0) break
    shown.push(item)
  }
  return { shown: shown.reverse(), earlier: items.length - shown.length }
}

export function capped(text: string): string {
  return clip(text, LIST_CHARS)
}

export function count(n: number, noun: string): string {
  return `${n} ${noun}${n === 1 ? '' : 's'}`
}
