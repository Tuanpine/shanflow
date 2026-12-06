// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { Session } from '@shared/protocol'

const onlyOne = <T,>(xs: T[]): T | undefined => (xs.length === 1 ? xs[0] : undefined)

const byShortId = (q: string, candidates: Session[]): Session[] =>
  /^[0-9a-f]{6,}$/i.test(q) ? candidates.filter((s) => s.id.toLowerCase().startsWith(q.toLowerCase())) : []

const exactNames = (q: string, candidates: Session[]): Session[] => {
  const name = q.toLowerCase()
  return candidates.filter((s) => s.title.toLowerCase() === name)
}

function titleMatches(q: string, candidates: Session[]): Session[] {
  const exact = exactNames(q, candidates)
  if (exact.length) return exact
  const name = q.toLowerCase()
  return candidates.filter((s) => s.title.toLowerCase().includes(name))
}

export function pickTarget(target: string, candidates: Session[], pinned: Session | undefined): Session | undefined {
  const q = target.trim().replace(/^#/, '')
  const byId = candidates.find((s) => s.id === q) ?? onlyOne(byShortId(q, candidates))
  if (byId) return byId
  const exact = exactNames(q, candidates)
  if (exact.length === 1) return exact[0]
  if (pinned && (!exact.length || exact.includes(pinned))) return pinned
  return onlyOne(titleMatches(q, candidates))
}

export function offeredFor(target: string, candidates: Session[]): { offered: Session[]; unmatched: boolean } {
  const matched = titleMatches(target.trim().replace(/^#/, ''), candidates)
  return matched.length > 1 ? { offered: matched, unmatched: false } : { offered: candidates, unmatched: !matched.length }
}
