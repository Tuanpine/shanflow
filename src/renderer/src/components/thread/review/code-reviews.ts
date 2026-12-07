// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useSyncExternalStore } from 'react'
import { useShallow } from 'zustand/react/shallow'
import type { CodeReview, CodeReviewItem } from '@shared/protocol'
import { deriveCodeReviews, isReviewPrompt, parseFixMessage, type CodeReviewEvent } from '@shared/code-review'
import { isCodeReview } from '@shared/tool-kind'
import { useStore, type ThreadItem } from '../../../store'
import { turnRunning } from '../../../store/session-status'
import { trace } from '../../lib/trace'

const log = trace('thread')

type ActionItem = Extract<ThreadItem, { role: 'action' }>

export const isCodeReviewItem = (it: ThreadItem): it is ActionItem => it.role === 'action' && isCodeReview(it.card.tool)

const counts = (it: ActionItem): boolean => !!it.card.codeReview && it.card.status !== 'error'

export const isReviewUpdate = (it: ThreadItem): boolean =>
  isCodeReviewItem(it) && counts(it) && !it.card.codeReview!.findings

const isFix = (it: ThreadItem): boolean =>
  it.role === 'user' && !it.nest && it.text.startsWith('Fix') && !!parseFixMessage(it.text)

export function withoutCodeReview(items: ThreadItem[]): { items: ThreadItem[]; review?: string | undefined } {
  if (!items.some(isCodeReviewItem)) return { items }
  const review = items.findLast((it) => isCodeReviewItem(it) && counts(it) && !!it.card.codeReview!.findings)?.id
  return { items: items.filter((it) => !isCodeReviewItem(it) || isReviewUpdate(it)), review }
}

const stepsByThread = new WeakMap<ThreadItem[], ThreadItem[]>()

export function reviewSteps(items: ThreadItem[] | undefined): ThreadItem[] {
  if (!items) return []
  let steps = stepsByThread.get(items)
  if (!steps) {
    steps = items.filter((it) => (isCodeReviewItem(it) && counts(it)) || isFix(it))
    stepsByThread.set(items, steps)
  }
  return steps
}

const promptItem = (items: ThreadItem[] | undefined): ThreadItem | undefined =>
  items?.findLast((it) => it.role === 'user' && !it.steer && !it.steeredIn)

const runningPrompt = (items: ThreadItem[] | undefined): string | undefined => promptItem(items)?.id

export const useReviewRunning = (sessionId: string): boolean =>
  useStore((s) => {
    const it = turnRunning(s, sessionId) ? promptItem(s.threads[sessionId]) : undefined
    return it?.role === 'user' && isReviewPrompt(it.text)
  })

export function sendCodeReview(sessionId: string, key: string, text: string, what: string): void {
  log('code-review', { sessionId, key, what })
  void useStore.getState().sendComposed({ sessionId, text })
}

export const plural = (n: number, word: string): string => `${n} ${word}${n === 1 ? '' : 's'}`

export function tally(items: CodeReviewItem[], dismissed: number): string {
  const count = (st: CodeReviewItem['status']): number => items.filter((it) => it.status === st).length
  const parts: [number, string][] = [
    [count('fixed'), 'fixed'],
    [count('no_change_needed'), 'no change needed'],
    [items.length - count('fixed') - count('no_change_needed'), 'open'],
    [dismissed, 'dismissed']
  ]
  return parts
    .filter(([n]) => n > 0)
    .map(([n, w]) => `${n} ${w}`)
    .join(', ')
}

function toEvent(it: ThreadItem, running: string | undefined): CodeReviewEvent {
  if (it.role === 'action') return { kind: 'call', id: it.id, call: it.card.codeReview! }
  const ids = it.role === 'user' ? parseFixMessage(it.text)!.ids : []
  return { kind: 'fix', ids, running: it.id === running }
}

const DISMISSED_KEY = 'codeReview.dismissed'
const DISMISSED_CAP = 500
let dismissed: readonly string[] | undefined
const listeners = new Set<() => void>()

function storedDismissed(): readonly string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(DISMISSED_KEY) ?? '[]')
    return Array.isArray(raw) ? (raw as string[]) : []
  } catch {
    return []
  }
}

const snapshot = (): readonly string[] => (dismissed ??= storedDismissed())

function writeDismissed(next: readonly string[]): void {
  dismissed = next.slice(-DISMISSED_CAP)
  localStorage.setItem(DISMISSED_KEY, JSON.stringify(dismissed))
  for (const l of listeners) l()
}

const subscribe = (l: () => void): (() => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

export const dismissedFlag = (key: string, id: string): string => `${key}:${id}`

export const dismissFinding = (key: string, id: string): void => writeDismissed([...snapshot(), dismissedFlag(key, id)])

export const restoreDismissed = (key: string): void =>
  writeDismissed(snapshot().filter((f) => !f.startsWith(`${key}:`)))

export const useDismissed = (): readonly string[] => useSyncExternalStore(subscribe, snapshot, snapshot)

export function useThreadReviews(sessionId: string): { reviews: CodeReview[]; dismissed: readonly string[] } {
  const steps = useStore(useShallow((s) => reviewSteps(s.threads[sessionId])))
  const running = useStore((s) => (turnRunning(s, sessionId) ? runningPrompt(s.threads[sessionId]) : undefined))
  const flags = useDismissed()
  return { reviews: deriveCodeReviews(steps.map((it) => toEvent(it, running))), dismissed: flags }
}

const withoutDismissed = (r: CodeReview, flags: readonly string[]): CodeReview => ({
  ...r,
  items: r.items.filter((it) => !flags.includes(dismissedFlag(r.key, it.id)))
})

export function useCodeReviews(sessionId: string): CodeReview[] {
  const { reviews, dismissed: flags } = useThreadReviews(sessionId)
  return reviews.map((r) => withoutDismissed(r, flags))
}

export const latestCodeReview = (reviews: readonly CodeReview[]): CodeReview | undefined => reviews.at(-1)
