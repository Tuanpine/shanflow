// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import {
  USAGE_SCHEMA_VERSION,
  type AppVersion,
  type DurationBucket,
  type MachineId,
  type UsageBatch,
  type UsageContext,
  type UsageErrorLine,
  type UsageLicensing,
  type UsageSampleMetric
} from '@shared/protocol'
import type { UsageTally } from '../ports'
import { ANALYTICS_POLICY, medianBucket } from './usage-policy'

export interface UsageFacts {
  machine: string
  appVersion: string
  channel: 'eap' | 'stable'
  platform: string
  osVersion: string
  arch: string
  licensing: UsageLicensing
}

const MACHINE = /^[0-9a-f]{64}$/
const SEMVER = /^\d+\.\d+\.\d+(-[0-9A-Za-z.]+)?$/

const osOf = (platform: string): UsageContext['os'] => (platform === 'darwin' || platform === 'win32' ? platform : 'linux')
const archOf = (arch: string): UsageContext['arch'] => (arch === 'arm64' || arch === 'x64' ? arch : 'other')
const WINDOWS_11_BUILD = 22000

function majorOf(platform: string, version: string): number {
  const major = Number.parseInt(version, 10) || 0
  const build = Number.parseInt(version.split('.')[2] ?? '', 10)
  return platform === 'win32' && major === 10 && build >= WINDOWS_11_BUILD ? 11 : major
}

export function usageContext(facts: UsageFacts): UsageContext {
  return {
    schemaVersion: USAGE_SCHEMA_VERSION,
    machine: (MACHINE.test(facts.machine) ? facts.machine : '0'.repeat(64)) as MachineId,
    appVersion: (SEMVER.test(facts.appVersion) ? facts.appVersion : '0.0.0') as AppVersion,
    channel: facts.channel,
    os: osOf(facts.platform),
    osMajor: majorOf(facts.platform, facts.osVersion),
    arch: archOf(facts.arch),
    licensing: facts.licensing
  }
}

function medians(tally: UsageTally): UsageBatch['medians'] {
  const out: UsageBatch['medians'] = {}
  for (const [metric, histogram] of Object.entries(tally.samples) as [UsageSampleMetric, Partial<Record<DurationBucket, number>>][]) {
    const median = medianBucket(histogram)
    if (median) out[metric] = median
  }
  return out
}

function withinBytes(errors: readonly UsageErrorLine[]): UsageErrorLine[] {
  let bytes = 0
  return errors.filter((e) => (bytes += Buffer.byteLength(JSON.stringify(e))) <= ANALYTICS_POLICY.errorBytesMax).map((e) => ({ ...e }))
}

export function usageBatch(context: UsageContext, tally: UsageTally, to: number): UsageBatch {
  return {
    ...context,
    from: tally.from ?? to,
    to,
    counts: { ...tally.counts },
    peaks: { ...tally.peaks },
    medians: medians(tally),
    activeMinutes: tally.activeMinutes,
    events: [...tally.events],
    ...(tally.errors?.length ? { errors: withinBytes(tally.errors) } : {})
  }
}
