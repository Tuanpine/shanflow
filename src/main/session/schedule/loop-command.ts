// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ScheduleNote, ScheduleWhen, SendReceipt } from '@shared/protocol'
import { describeWhen, parseLoop } from '@shared/schedule-time'
import { isLoopCommand, loopArgs } from '@shared/slash-commands'
import type { SessionStore } from '../../ports'
import { logger } from '../../platform/logger'
import type { ScheduleSessionCore } from './schedule-core'

const log = logger('loop-command')

const LOOP: SendReceipt = { kind: 'command', command: 'loop' }
const USAGE: SendReceipt = { ...LOOP, usage: true }

export interface LoopDeps {
  core: ScheduleSessionCore | undefined
  note(sessionId: string, note: ScheduleNote): void
  sessions: Pick<SessionStore, 'getSession'>
}

export function runLoopCommand(sessionId: string, prompt: string, deps: LoopDeps): SendReceipt | undefined {
  if (!isLoopCommand(prompt)) return undefined
  if (!deps.core) {
    log.warn(`[${sessionId.slice(0, 8)}] /loop before the scheduler is up: dropped`)
    return LOOP
  }
  const loop = parseLoop(loopArgs(prompt))
  const session = deps.sessions.getSession(sessionId)
  if (!loop || !session) return usage(sessionId, deps)
  const when: ScheduleWhen = { kind: 'every', minutes: loop.minutes }
  try {
    const target = { kind: 'session', sessionId: session.id } as const
    const saved = deps.core.save({ projectId: session.projectId, name: '', prompt: loop.prompt, when, target }, 'loop')
    const rounded = loop.roundedFrom === undefined ? {} : { roundedFrom: loop.roundedFrom }
    deps.note(sessionId, { kind: 'repeating', taskId: saved.id, summary: describeWhen(when), prompt: loop.prompt, ...rounded })
  } catch (error) {
    log.warn(`[${sessionId.slice(0, 8)}] /loop not saved: ${error instanceof Error ? error.message : String(error)}`)
    return usage(sessionId, deps)
  }
  return LOOP
}

function usage(sessionId: string, deps: LoopDeps): SendReceipt {
  deps.note(sessionId, { kind: 'loop-usage' })
  return USAGE
}
