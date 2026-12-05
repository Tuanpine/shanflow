// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { BrowserPage, SmartRunView } from '@shared/protocol'
import { loopbackUrls, parseUrl as parse } from '@shared/loopback'

export interface RunningPage {
  url: string
  origin: string
  host: string
  runId: string
  runName: string
}

type Served = Pick<RunningPage, 'url' | 'origin' | 'host'>

const NO_STEPS: readonly string[] = []
const scans = new WeakMap<readonly string[], Served[]>()

function servedIn(steps: readonly string[]): Served[] {
  const known = scans.get(steps)
  if (known) return known
  const byOrigin = new Map<string, Served>()
  for (const url of loopbackUrls(steps.join('\n'))) {
    if (!byOrigin.has(url.origin)) byOrigin.set(url.origin, { url: url.href, origin: url.origin, host: url.host })
  }
  const served = [...byOrigin.values()]
  scans.set(steps, served)
  return served
}

export function servedBy(run: SmartRunView, output: Readonly<Record<string, string[]>>): RunningPage[] {
  return servedIn(output[run.id] ?? NO_STEPS).map((s) => ({ ...s, runId: run.id, runName: run.name }))
}

export function runningPages(
  runs: readonly SmartRunView[],
  output: Readonly<Record<string, string[]>>,
  open: readonly BrowserPage[]
): RunningPage[] {
  const taken = new Set(open.map((p) => parse(p.url)?.origin))
  const rows = new Map<string, RunningPage>()
  const served = runs.filter((run) => run.status === 'running').flatMap((run) => servedBy(run, output))
  for (const page of served) if (!taken.has(page.origin) && !rows.has(page.origin)) rows.set(page.origin, page)
  return [...rows.values()]
}

export function lastServedBy(
  runs: readonly SmartRunView[],
  output: Readonly<Record<string, string[]>>,
  url: string
): SmartRunView | undefined {
  const origin = parse(url)?.origin
  if (!origin) return undefined
  return runs.find((run) => servedBy(run, output).some((page) => page.origin === origin))
}
