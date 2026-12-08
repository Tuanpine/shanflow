// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { EngineLimits, EngineLimitWindow } from '@shared/protocol'
import { logger } from '../../platform/logger'
import type { EngineLimitFeed } from '../../ports'
import type { SpawnedAgy } from './process'

export const AGY_USAGE_ARGV: readonly string[] = ['usage', '--json']

const RUN_TIMEOUT_MS = 20_000
const FRESH_MS = 60_000
const WEEK_MINS = 10_080
const FIVE_HOURS_MINS = 300

const log = logger('antigravity/usage')

interface Bucket {
  id?: string
  window?: string
  display_name?: string
  remaining_fraction?: number
  reset_time?: string
  reset_in_seconds?: number
}

interface Group {
  id?: string
  name?: string
  display_name?: string
  buckets?: Bucket[]
}

interface Envelope {
  command?: { data?: { groups?: Group[] } }
  data?: { groups?: Group[] }
  groups?: Group[]
}

export function parseAgyUsage(stdout: string, at: number): EngineLimits | null {
  let raw: Envelope
  try {
    raw = JSON.parse(stdout) as Envelope
  } catch {
    return null
  }
  const groups = raw.command?.data?.groups ?? raw.data?.groups ?? raw.groups ?? []
  const pools = groups.map((g, gi) => (g.buckets ?? []).map((b, bi) => windowOf(g, b, `${gi}.${bi}`, at))).filter((p) => p.length > 0)
  const windows = pools.flat()
  if (windows.length === 0) return null
  const reached = pools.every((p) => p.some((w) => w.usedPercent >= 100))
  return { engine: 'antigravity', windows, ...(reached ? { reached: true as const } : {}), at }
}

function windowOf(g: Group, b: Bucket, index: string, at: number): EngineLimitWindow {
  const group = (g.display_name ?? g.name ?? g.id ?? 'Antigravity').replace(/\s+models?$/i, '')
  const span = spanOf(b)
  const resetsAt = resetOf(b, at)
  const used = Math.round((1 - Math.min(1, Math.max(0, b.remaining_fraction ?? 0))) * 100)
  return {
    id: `antigravity:${g.id ?? group}:${b.id ?? b.window ?? index}`,
    label: `${group} · ${span.label}`,
    usedPercent: used,
    ...(resetsAt ? { resetsAt } : {}),
    ...(span.mins ? { windowMins: span.mins } : {})
  }
}

function spanOf(b: Bucket): { label: string; mins?: number } {
  const named = `${b.window ?? ''} ${b.id ?? ''} ${b.display_name ?? ''}`
  if (/week/i.test(named)) return { label: 'Weekly limit', mins: WEEK_MINS }
  if (/5|five|hour/i.test(named)) return { label: '5-hour limit', mins: FIVE_HOURS_MINS }
  return { label: b.display_name ?? b.window ?? b.id ?? 'Limit' }
}

function resetOf(b: Bucket, at: number): string | undefined {
  const ms = b.reset_time ? Date.parse(b.reset_time) : Number.NaN
  if (Number.isFinite(ms) && ms > 0) return new Date(ms).toISOString()
  return b.reset_in_seconds ? new Date(at + b.reset_in_seconds * 1000).toISOString() : undefined
}

export async function runAgyCommand(agy: SpawnedAgy, timeoutMs = RUN_TIMEOUT_MS): Promise<{ code: number | null; stdout: string }> {
  const lines: string[] = []
  agy.transport.onLine((l) => lines.push(l))
  const drained = new Promise<void>((resolve) => agy.transport.onClose(() => resolve()))
  agy.closeStdin?.()
  let timer: NodeJS.Timeout | undefined
  const timedOut = new Promise<null>((resolve) => {
    timer = setTimeout(() => {
      agy.kill('SIGKILL', true)
      resolve(null)
    }, timeoutMs)
    timer.unref?.()
  })
  const code = await Promise.race([Promise.all([agy.exited, drained]).then(([c]) => c), timedOut])
  clearTimeout(timer)
  return { code, stdout: lines.join('\n') }
}

export interface AgyUsageDeps {
  spawn(argv: string[]): SpawnedAgy
  now?: () => number
}

export class AgyUsage implements EngineLimitFeed {
  private last: { at: number; limits: EngineLimits | null } | undefined
  private failure: string | undefined
  private readonly listeners = new Set<(limits: EngineLimits) => void>()
  private inFlight: Promise<EngineLimits | null> | undefined

  public constructor(private readonly deps: AgyUsageDeps) {}

  public limits(): Promise<EngineLimits | null> {
    const now = this.now()
    if (this.last && now - this.last.at < FRESH_MS) return Promise.resolve(this.last.limits)
    this.inFlight ??= this.read(now).finally(() => (this.inFlight = undefined))
    return this.inFlight
  }

  public onLimits(listener: (limits: EngineLimits) => void): () => void {
    this.listeners.add(listener)
    return () => void this.listeners.delete(listener)
  }

  public onPlanWall(): () => void {
    return () => {}
  }

  public forget(): void {
    this.last = undefined
  }

  private async read(at: number): Promise<EngineLimits | null> {
    let limits: EngineLimits | null = null
    let failure: string | undefined
    try {
      const { code, stdout } = await runAgyCommand(this.deps.spawn([...AGY_USAGE_ARGV]))
      limits = code === 0 ? parseAgyUsage(stdout, at) : null
      if (!limits) failure = `agy usage gave no quota (exit ${code})`
    } catch (err) {
      failure = `agy usage failed: ${err instanceof Error ? err.message : String(err)}`
    }
    this.last = { at, limits }
    this.note(failure)
    if (limits) for (const l of this.listeners) l(limits)
    return limits
  }

  private note(failure: string | undefined): void {
    if (failure && failure !== this.failure) log.warn(failure)
    else if (!failure && this.failure) log.info('agy usage reads again')
    this.failure = failure
  }

  private now(): number {
    return (this.deps.now ?? Date.now)()
  }
}
