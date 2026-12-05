// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { DurationBucket, UsageCountKey, UsageErrorLine, UsageEvent, UsagePeakMetric, UsageSampleMetric } from '@shared/protocol'
import type { StoredUsage, UsageTally } from '../ports'
import { ANALYTICS_POLICY } from './usage-policy'

const emptyTally = (): UsageTally => ({ counts: {}, peaks: {}, samples: {}, activeMinutes: 0, events: [] })

export const emptyUsage = (): StoredUsage => ({ tally: emptyTally() })

function addInto<K extends string>(into: Partial<Record<K, number>>, from: Partial<Record<K, number>>): void {
  for (const [key, n] of Object.entries(from) as [K, number][]) into[key] = (into[key] ?? 0) + n
}

const sameLine = (a: UsageErrorLine, b: UsageErrorLine): boolean => a.level === b.level && a.scope === b.scope && a.text === b.text

function addError(errors: UsageErrorLine[], line: UsageErrorLine, context?: () => string[]): void {
  const same = errors.find((e) => sameLine(e, line))
  if (same) same.count += line.count
  else if (errors.length < ANALYTICS_POLICY.errorsMax) {
    const lead = context?.() ?? []
    errors.push(lead.length ? { ...line, context: lead } : { ...line })
  }
}

export class UsageLedger {
  public constructor(public readonly state: StoredUsage) {}

  public count(at: number, keys: readonly UsageCountKey[]): void {
    const counts = this.tally(at).counts
    for (const key of keys) counts[key] = (counts[key] ?? 0) + 1
  }

  public peak(at: number, metric: UsagePeakMetric, value: number): void {
    const peaks = this.tally(at).peaks
    peaks[metric] = Math.max(peaks[metric] ?? 0, value)
  }

  public sample(at: number, metric: UsageSampleMetric, bucket: DurationBucket): void {
    const histogram = (this.tally(at).samples[metric] ??= {})
    histogram[bucket] = (histogram[bucket] ?? 0) + 1
  }

  public addMinute(at: number): void {
    this.tally(at).activeMinutes++
  }

  public event(at: number, event: UsageEvent): void {
    this.tally(at).events.push(event)
  }

  public error(at: number, line: Omit<UsageErrorLine, 'count' | 'context'>, context: () => string[]): void {
    addError((this.tally(at).errors ??= []), { ...line, count: 1 }, context)
  }

  public take(): UsageTally | null {
    const taken = this.state.tally
    if (taken.from === undefined) return null
    this.state.tally = emptyTally()
    return taken
  }

  public restore(back: UsageTally): void {
    const into = this.tally(back.from ?? 0)
    into.from = Math.min(into.from ?? Infinity, back.from ?? Infinity)
    addInto(into.counts, back.counts)
    for (const [metric, value] of Object.entries(back.peaks) as [UsagePeakMetric, number][]) {
      into.peaks[metric] = Math.max(into.peaks[metric] ?? 0, value)
    }
    for (const [metric, histogram] of Object.entries(back.samples) as [UsageSampleMetric, Partial<Record<DurationBucket, number>>][]) {
      addInto((into.samples[metric] ??= {}), histogram)
    }
    into.activeMinutes += back.activeMinutes
    into.events = [...back.events, ...into.events]
    if (back.errors?.length) {
      const errors = back.errors.map((e) => ({ ...e }))
      for (const line of into.errors ?? []) addError(errors, line)
      into.errors = errors
    }
  }

  public dropBefore(cutoff: number): void {
    if ((this.state.tally.from ?? Infinity) < cutoff) this.clear()
  }

  public clear(): void {
    this.state.tally = emptyTally()
  }

  private tally(at: number): UsageTally {
    this.state.tally.from ??= at
    return this.state.tally
  }
}
