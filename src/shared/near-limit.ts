// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentEngine, EngineAuth, ExternalEngine, NearLimitWarning } from './protocol'
import { enginesMixed } from './codex'

const ACCOUNT_WINDOW_NAMES: Record<string, string> = { five_hour: '5-hour', seven_day: 'weekly' }
const HOUSE_WORDS = /\b(Daily|Weekly)\b/g

export function codexWindowName(label: string): string {
  return label.replace(/\s*limit$/i, '').replace(HOUSE_WORDS, (word) => word.toLowerCase()) || 'plan'
}

export function nearLimitWindowName(w: NearLimitWarning): string {
  if (w.label !== undefined) return codexWindowName(w.label)
  return w.modelLabel !== undefined ? `weekly ${w.modelLabel}` : (ACCOUNT_WINDOW_NAMES[w.windowId] ?? 'plan')
}

export function nearLimitUsedUp(w: NearLimitWarning): boolean {
  return w.used >= 100
}

function limitName(w: NearLimitWarning, engine?: string): string {
  return engine ? `${engine} ${nearLimitWindowName(w)}` : nearLimitWindowName(w)
}

const capitalized = (s: string): string => `${s.charAt(0).toUpperCase()}${s.slice(1)}`

export function nearLimitFact(w: NearLimitWarning, engine?: string): [before: string, pct: string, after: string] {
  const name = limitName(w, engine)
  if (nearLimitUsedUp(w)) return [`Your ${name} limit is `, 'used up', '']
  return ['', 100 - w.used < 1 ? 'Under 1%' : `${100 - Math.round(w.used)}%`, ` of your ${name} limit left`]
}

export function nearLimitSheetFact(w: NearLimitWarning, engine?: string): [before: string, pct: string, after: string] {
  if (!nearLimitUsedUp(w)) return nearLimitFact(w, engine)
  return [`${capitalized(limitName(w, engine))} limit `, 'used up', '']
}

export function nearLimitSheetThen(w: NearLimitWarning, now: number): string {
  const at = fmtNearLimitReset(w.resetsAt, now).replace(/^at /, '')
  const billing =
    w.pastLimit !== 'billing' || w.modelLabel !== undefined
      ? ''
      : nearLimitUsedUp(w)
        ? 'extra usage is billing now'
        : 'billed after that'
  return [billing, at && `resets ${at}`]
    .filter(Boolean)
    .map((s) => `· ${s}`)
    .join(' ')
}

export function fmtNearLimitReset(resetsAt: string, now: number): string {
  if (!resetsAt) return ''
  const at = new Date(resetsAt)
  const time = at.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
  if (at.toDateString() === new Date(now).toDateString()) return `at ${time}`
  return `${at.toLocaleDateString(undefined, { weekday: 'short' })} at ${time}`
}

export function nearLimitThen(w: NearLimitWarning, now: number): string {
  const at = fmtNearLimitReset(w.resetsAt, now)
  const resets = at && `Resets ${at}`
  if (w.modelLabel !== undefined) return resets && `${resets}.`
  const billing =
    w.pastLimit !== 'billing'
      ? ''
      : nearLimitUsedUp(w)
        ? 'Extra usage billing has started'
        : 'Past it, extra usage billing starts'
  return [billing, resets]
    .filter(Boolean)
    .map((s) => `${s}.`)
    .join(' ')
}

export function nearLimitTitle(ws: readonly NearLimitWarning[]): string {
  return ws.some((w) => nearLimitUsedUp(w) && w.modelLabel === undefined) ? 'Plan limit reached' : 'Near your plan limit'
}

export function nearLimitLine(w: NearLimitWarning, now: number, engine?: string): string {
  return [`${nearLimitFact(w, engine).join('')}.`, nearLimitThen(w, now)].filter(Boolean).join(' ')
}

export function nearLimitKeepTip(ws: readonly NearLimitWarning[]): string {
  return `Hide until ${ws.length === 1 ? `the ${nearLimitWindowName(ws[0]!)} limit resets` : 'they reset'}`
}

function noticeTitle(w: NearLimitWarning, engine?: string): string {
  return `${capitalized(limitName(w, engine))} limit ${nearLimitUsedUp(w) ? 'used up' : 'almost used'}`
}

export function nearLimitNotice(ws: readonly NearLimitWarning[], now: number, engine?: string): { title: string; body: string } {
  const title = ws.length === 1 ? noticeTitle(ws[0]!, engine) : nearLimitTitle(ws)
  return { title, body: ws.map((w) => nearLimitLine(w, now, engine)).join('\n') }
}

export function namedNearLimitEngine(
  engine: AgentEngine,
  auth: Partial<Record<ExternalEngine, Pick<EngineAuth, 'state'>>>
): AgentEngine | undefined {
  return engine !== 'claude' || enginesMixed(auth) ? engine : undefined
}
