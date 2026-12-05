// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { HistoryItem, PlanStep } from '@shared/protocol'

export const shownPlans = new Map<string, PlanStep[]>()

export const stoppedSteps = (steps: PlanStep[]): PlanStep[] =>
  steps.map((s) => (s.status === 'in-progress' ? { ...s, status: 'pending' as const } : s))

export function stopPlanItem(item: HistoryItem | undefined): void {
  if (item?.kind === 'plan') item.steps = stoppedSteps(item.steps)
}

export const MAX_PLAN_STEPS = 12
const MAX_STEP_CHARS = 160

export interface PlanUpdate {
  steps?: PlanStep[] | undefined
  reply: string
}

const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : '')

const stepStatus = (s: unknown): PlanStep['status'] =>
  s === 'completed' ? 'done' : s === 'in_progress' ? 'in-progress' : 'pending'

export function planItems(items: readonly unknown[]): PlanStep[] {
  const steps: PlanStep[] = []
  for (const raw of items) {
    if (!raw || typeof raw !== 'object') continue
    const item = raw as Record<string, unknown>
    const text = str(item.content).slice(0, MAX_STEP_CHARS)
    if (!text) continue
    const session = str(item.session)
    steps.push({ id: String(steps.length), text, status: stepStatus(item.status), ...(session && { session }) })
    if (steps.length >= MAX_PLAN_STEPS) break
  }
  return steps
}

const isStep = (n: unknown, length: number): n is number =>
  typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= length

function advanced(prev: PlanStep[], args: Record<string, unknown>, advance: boolean): PlanStep[] {
  const next = prev.map((s) => s.status)
  for (const n of Array.isArray(args.done) ? args.done : []) if (isStep(n, next.length)) next[n - 1] = 'done'
  if (isStep(args.start, next.length)) next[args.start - 1] = 'in-progress'
  if (advance) {
    const now = next.indexOf('in-progress')
    if (now >= 0) next[now] = 'done'
    const after = next.indexOf('pending', now + 1)
    const start = after >= 0 ? after : next.indexOf('pending')
    if (start >= 0) next[start] = 'in-progress'
  }
  return prev.map((s, i) => (s.status === next[i] ? s : { ...s, status: next[i]! }))
}

function where(steps: PlanStep[]): string {
  const now = steps.flatMap((s, i) => (s.status === 'in-progress' ? [i + 1] : []))
  if (now.length === 1) return `step ${now[0]} of ${steps.length} is in progress`
  if (now.length > 1)
    return `steps ${now.join(', ')} of ${steps.length} are in progress; keep one and send {"done": [n]} for any you finished`
  const done = steps.filter((s) => s.status === 'done').length
  return done === steps.length
    ? 'every step is done'
    : `no step is in progress (${done} of ${steps.length} done); {"start": n} starts one`
}

const outOfRange = (length: number | undefined): string =>
  `Error: nothing changed: done and start take whole step numbers counted from 1, and ${length === undefined ? `a list has at most ${MAX_PLAN_STEPS} steps` : `the list has ${length} step${length === 1 ? '' : 's'}`}. Send the update again with numbers that name a step, or the whole list ({"items": [...]}) if the plan changed.`

function nextHint(steps: PlanStep[]): string {
  const now = steps.findIndex((s) => s.status === 'in-progress')
  if (now < 0 || steps.filter((s) => s.status === 'in-progress').length > 1) return ''
  const after = steps.findIndex((s, i) => i > now && s.status === 'pending')
  const next = after >= 0 ? after : steps.findIndex((s) => s.status === 'pending')
  return next >= 0
    ? ` When you start step ${next + 1}, send {"advance": true} with its first tool call.`
    : ' That is the last step: leave it in_progress, and the app checks it off when the turn ends normally.'
}

function shown(steps: PlanStep[], update: boolean): string {
  return [
    `Plan shown: ${where(steps)}.${nextHint(steps)}`,
    ...(update
      ? [
          "`advance`, `done` and `start` were ignored because `items` sets every step's status; if they still apply, send them without `items` alongside your next tool call."
        ]
      : [])
  ].join(' ')
}

export function applyPlanUpdate(prev: PlanStep[] | undefined, args: Record<string, unknown>): PlanUpdate {
  const numbers = [...(Array.isArray(args.done) ? args.done : []), ...(args.start === undefined ? [] : [args.start])]
  const advance = args.advance === true || args.advance === 'true'
  const update = advance || numbers.length > 0
  if (Array.isArray(args.items)) {
    const steps = planItems(args.items)
    if (steps.length === 0) return { reply: 'Error: items needs at least one step with content and status.' }
    return { steps, reply: shown(steps, update) }
  }
  if (!update)
    return {
      reply: 'Error: nothing to apply. Send the whole plan as {"items": [...]}, or {"advance": true}, or {"done": [n], "start": m}.'
    }
  if (numbers.some((n) => !isStep(n, prev?.length ?? MAX_PLAN_STEPS))) return { reply: outOfRange(prev?.length) }
  if (!prev) return { reply: 'Error: no plan is shown yet. Send the whole list first: {"items": [...]}.' }
  const steps = advanced(prev, args, advance)
  return { steps, reply: `Plan updated: ${where(steps)}.${nextHint(steps)}` }
}
