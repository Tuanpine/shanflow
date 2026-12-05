// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentQuestion } from '@shared/protocol'

export interface Draft {
  picks: string[]
  other: boolean
  text: string
}

export const otherAllowed = (q: AgentQuestion): boolean => q.allowOther !== false
export const directInput = (q: AgentQuestion): boolean => q.options.length === 0 && otherAllowed(q)

export function initialDrafts(questions: AgentQuestion[], async: boolean): Draft[] {
  return questions.map((q) => ({ picks: async && q.options[0] ? [q.options[0].label] : [], other: false, text: '' }))
}

export function answersOf(q: AgentQuestion, d: Draft): string[] {
  const custom = (d.other || directInput(q)) && d.text.trim()
  return custom ? [...d.picks, custom] : d.picks
}

const edit = (drafts: Draft[], qi: number, change: (d: Draft) => Draft): Draft[] =>
  drafts.map((d, i) => (i === qi ? change(d) : d))

export function toggle(drafts: Draft[], qi: number, label: string, multi: boolean): Draft[] {
  return edit(drafts, qi, (d) => {
    if (!multi) return { ...d, picks: [label], other: false }
    const picks = d.picks.includes(label) ? d.picks.filter((l) => l !== label) : [...d.picks, label]
    return { ...d, picks }
  })
}

export function toggleOther(drafts: Draft[], qi: number, multi: boolean): Draft[] {
  return edit(drafts, qi, (d) => ({ ...d, other: !d.other, picks: !multi && !d.other ? [] : d.picks }))
}

export const setText = (drafts: Draft[], qi: number, text: string): Draft[] => edit(drafts, qi, (d) => ({ ...d, text }))

export function nextUnanswered(questions: AgentQuestion[], drafts: Draft[], from: number): number {
  const n = questions.length
  for (let step = 1; step < n; step++) {
    const qi = (from + step) % n
    if (!answersOf(questions[qi]!, drafts[qi]!).length) return qi
  }
  return -1
}
