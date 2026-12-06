// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { CodeReviewItem } from '@shared/protocol'

export type ChangesFinding = CodeReviewItem & { path: string }

export interface FileMark {
  open: number
  fixing: number
}

export const isDrawn = (it: CodeReviewItem): boolean =>
  it.status === 'open' || it.status === 'skipped' || it.status === 'fixing'

export const isOpen = (it: CodeReviewItem): boolean => it.status === 'open' || it.status === 'skipped'

export function fileMarks(items: readonly ChangesFinding[]): Map<string, FileMark> {
  const marks = new Map<string, FileMark>()
  for (const it of items.filter(isDrawn)) {
    const m = marks.get(it.path) ?? { open: 0, fixing: 0 }
    marks.set(it.path, isOpen(it) ? { ...m, open: m.open + 1 } : { ...m, fixing: m.fixing + 1 })
  }
  return marks
}

export const openCount = (items: readonly CodeReviewItem[]): number => items.filter(isOpen).length

export const firstOpen = <T extends CodeReviewItem>(items: readonly T[]): T | undefined =>
  items.find(isOpen) ?? items.find(isDrawn)

export function stepFinding(items: readonly CodeReviewItem[], curId: string, dir: 1 | -1): string | null {
  const at = items.findIndex((it) => it.id === curId)
  if (at < 0) return null
  for (let i = at + dir; i >= 0 && i < items.length; i += dir) if (isDrawn(items[i]!)) return items[i]!.id
  return null
}

export const findingOrdinal = (items: readonly CodeReviewItem[], id: string): number =>
  items.findIndex((it) => it.id === id) + 1

export function findingSuffix(items: readonly CodeReviewItem[]): string {
  const fixing = items.filter((it) => it.status === 'fixing').length
  const fixed = items.filter((it) => it.status === 'fixed').length
  return [fixing && `${fixing} fixing`, fixed && `${fixed} fixed`]
    .filter(Boolean)
    .map((p) => ` · ${p}`)
    .join('')
}
