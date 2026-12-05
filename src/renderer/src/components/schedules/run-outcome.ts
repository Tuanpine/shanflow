// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { RunWhy, ScheduledRun, SessionStatus } from '@shared/protocol'
import { ENGINE_NAME } from '@shared/codex'
import { formatClock } from '@shared/schedule-time'
import { firstLine } from './when-words'

export type RunGlyph = 'run' | 'perm' | 'ask' | 'done' | 'idle' | 'error' | 'halt' | 'x' | 'dash' | 'clock'

export type RunFix = 'sign-in' | 'choose-model'

export interface RunLine {
  glyph: RunGlyph
  text: string
  tone: 'reply' | 'need' | 'fact'
  fix?: RunFix
  title?: string
}

export interface RunLive {
  status?: SessionStatus | undefined
  unseen: boolean
}

interface NotStarted {
  short: string
  text: string
  glyph: RunGlyph
  fix?: RunFix
  title?: string
}

export function notStarted(why: RunWhy | undefined): NotStarted {
  switch (why?.kind) {
    case 'signed-out':
      return { short: 'Signed out', text: 'signed out', glyph: 'x', fix: 'sign-in', title: `${ENGINE_NAME[why.engine]} is signed out` }
    case 'usage-limit':
      return { short: 'Usage limit', text: usageLimitText(why.resetsAt), glyph: 'clock', title: `${ENGINE_NAME[why.engine]} is at its usage limit` }
    case 'engine-unavailable':
      return { short: `${ENGINE_NAME[why.engine]} unavailable`, text: `${ENGINE_NAME[why.engine]} unavailable`, glyph: 'x' }
    case 'model-unavailable':
      return { short: 'Model gone', text: 'model no longer offered', glyph: 'x', fix: 'choose-model', title: `${why.model} is no longer offered` }
    case 'folder-missing':
      return { short: 'Folder missing', text: 'project folder missing', glyph: 'x', title: `${why.path} is missing` }
    case 'bypass-not-allowed':
      return { short: 'Not in Bypass', text: 'Bypass not allowed', glyph: 'x', title: 'Agent-made; can’t run in Bypass' }
    case 'error':
      return { short: 'Didn’t start', text: 'an error', glyph: 'x', title: why.message }
    default:
      return { short: 'Didn’t start', text: 'unknown reason', glyph: 'x' }
  }
}

const usageLimitText = (resetsAt: number | undefined): string =>
  resetsAt ? `usage limit, reset ${formatClock(resetsAt)}` : 'usage limit'

function liveLine(live: RunLive): RunLine {
  if (live.status === 'awaiting-permission') return { glyph: 'perm', text: 'Needs you', tone: 'need' }
  if (live.status === 'awaiting-input') return { glyph: 'ask', text: 'Needs you', tone: 'need' }
  return { glyph: 'run', text: 'Running', tone: 'fact' }
}

function doneLine(run: ScheduledRun, live: RunLive): RunLine {
  const said = firstLine(run.gist ?? run.reply ?? '')
  return { glyph: live.unseen ? 'done' : 'idle', text: said || 'Finished', tone: said ? 'reply' : 'fact' }
}

export function runLine(run: ScheduledRun, live: RunLive, newest: boolean): RunLine {
  switch (run.outcome) {
    case 'running':
      return liveLine(live)
    case 'done':
      return doneLine(run, live)
    case 'skipped':
      return { glyph: 'dash', text: 'Skipped: last run still going', tone: 'fact' }
    case 'failed':
      return { glyph: 'error', text: 'Failed: the session ended on an error', tone: 'fact', ...whyTitle(run.why) }
    case 'stopped':
      return { glyph: 'halt', text: run.why?.kind === 'app-quit' ? 'Stopped: ShanFlow quit' : 'Stopped', tone: 'fact' }
    case 'not-started': {
      const n = notStarted(run.why)
      return { glyph: n.glyph, text: `Didn’t start: ${n.text}`, tone: 'fact', ...(n.title ? { title: n.title } : {}), ...(newest && n.fix ? { fix: n.fix } : {}) }
    }
  }
}

const whyTitle = (why: RunWhy | undefined): { title?: string } => (why?.kind === 'error' ? { title: why.message } : {})
