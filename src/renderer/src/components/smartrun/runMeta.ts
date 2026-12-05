// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { SmartRunAsk, SmartRunView } from '@shared/protocol'
import { relAgo } from '../lib/rel-time'

export function fmtElapsed(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000))
  return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${s % 60}s`
}

export function runDisabledReason(run: SmartRunView): string | null {
  if (run.status === 'analyzing') return 'Analyzing'
  if (!run.steps.length) return 'No command yet'
  return null
}

export const pendingAsks = (run: SmartRunView): SmartRunAsk[] =>
  (run.asks ?? []).filter((a) => !run.allowed?.includes(a.step))

export const asksFirst = (run: SmartRunView): boolean => pendingAsks(run).length > 0

export function stopRunTip(run: SmartRunView): string | undefined {
  return run.stop ? 'Runs stop script' : undefined
}

export function fmtDuration(ms: number): string {
  return ms < 60_000 ? `${(ms / 1000).toFixed(1)}s` : `${(ms / 60_000).toFixed(1)}m`
}

export function fmtShort(ms: number): string {
  const s = Math.round(ms / 1000)
  if (s < 60) return `${s}s`
  return s < 3600 ? `${Math.floor(s / 60)}m` : `${Math.floor(s / 3600)}h`
}

export const runVerb = (run: SmartRunView): 'Run' | 'Start' => (run.type === 'service' ? 'Start' : 'Run')

export function readyAddress(run: SmartRunView): { host: string; url: string } | null {
  if (run.status !== 'running' || run.service?.state !== 'ready') return null
  const url = run.service.url
  return { host: url.replace(/^https?:\/\//, '').replace(/\/$/, ''), url }
}

export interface RowEnd {
  text: string
  tip?: string
  tone: '' | 'ok' | 'bad'
}

export function settledEnd(run: SmartRunView): RowEnd | null {
  if (run.status === 'analyzing') return { text: 'analyzing…', tone: '' }
  const last = run.lastResult
  if (!last || run.status === 'running' || run.status === 'idle') return null
  const ago = relAgo(last.at)
  if (run.status === 'stopped') return { text: '■ stopped', tip: `Stopped after ${fmtShort(last.durationMs)} · ${ago}`, tone: 'ok' }
  const exit = last.exitCode ?? '?'
  if (run.type === 'service')
    return { text: '✗ crashed', tip: `Exited ${exit} after ${fmtShort(last.durationMs)} · ${ago}`, tone: 'bad' }
  if (run.status === 'failed')
    return {
      text: `✗ exit ${exit} · ${fmtShort(last.durationMs)}`,
      tip: `Failed · exit ${exit} · after ${fmtDuration(last.durationMs)} · ${ago}`,
      tone: 'bad'
    }
  return { text: `✓ ${fmtShort(last.durationMs)}`, tip: `Passed in ${fmtDuration(last.durationMs)} · ${ago}`, tone: 'ok' }
}

export const UNSEEN_TIP = 'Running · it never showed an address or a port'
