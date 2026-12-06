// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { logger } from '../../platform/logger'
import { isSinglePid } from '../../platform/process-group'
import type { AcpProcess } from './process'
import type { AcpConnection } from './wire/connection'

export interface StopTimings {
  cancelGraceMs: number
  closeGraceMs: number
  termGraceMs: number
}

export const STOP_TIMINGS: StopTimings = { cancelGraceMs: 10_000, closeGraceMs: 5_000, termGraceMs: 2_000 }

export type KillPid = (pid: number, signal: 'SIGTERM' | 'SIGKILL') => void

export const killPid: KillPid = (pid, signal) => {
  if (!isSinglePid(pid)) return
  try {
    process.kill(pid, signal)
  } catch {
  }
}

const log = logger('antigravity/acp-stop')

export const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms).unref?.())

export interface SweepTarget {
  process: Pick<AcpProcess, 'tree'>
  mcpCommands: readonly string[]
}

export async function sweepSurvivors(t: SweepTarget, timings: Pick<StopTimings, 'termGraceMs'> = STOP_TIMINGS, kill: KillPid = killPid): Promise<number> {
  const rows = await t.process.tree.survivors(t.mcpCommands).catch((err: unknown) => {
    log.warn(`survivors not read: ${err instanceof Error ? err.message : String(err)}`)
    return []
  })
  if (!rows.length) return 0
  for (const row of rows) kill(row.pid, 'SIGTERM')
  await sleep(timings.termGraceMs)
  for (const row of rows) kill(row.pid, 'SIGKILL')
  return rows.length
}

export interface StopTarget extends SweepTarget {
  sessionId: string
  conn: Pick<AcpConnection, 'notify'>
  process: Pick<AcpProcess, 'tree' | 'killTree'>
  ended: Promise<void>
  forceEnd(): void
  timings?: StopTimings | undefined
  kill?: KillPid | undefined
}

export class AcpStop {
  private cancelled = false
  private stopping: Promise<void> | undefined

  public constructor(private readonly t: StopTarget) {}

  public get requested(): boolean {
    return this.cancelled
  }

  public cancel(): void {
    if (this.cancelled) return
    this.cancelled = true
    this.t.conn.notify('session/cancel', { sessionId: this.t.sessionId })
  }

  public stop(): Promise<void> {
    this.stopping ??= this.ladder()
    return this.stopping
  }

  private async ladder(): Promise<void> {
    const timings = this.t.timings ?? STOP_TIMINGS
    this.cancel()
    const answered = await this.endsWithin(timings.cancelGraceMs)
    await sweepSurvivors(this.t, timings, this.t.kill)
    if (answered) return
    this.t.process.killTree('SIGKILL')
    if (!(await this.endsWithin(timings.closeGraceMs))) this.t.forceEnd()
  }

  private endsWithin(ms: number): Promise<boolean> {
    return Promise.race([this.t.ended.then(() => true), sleep(ms).then(() => false)])
  }
}
