// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { execFile } from 'node:child_process'
import { realpath } from 'node:fs/promises'
import { promisify } from 'node:util'
import { logger } from '../platform/logger'
import type { ReapTarget } from './command-ledger'
import { isCodeModeHost, runsAnyOf, START_TIE_BREAK_MS, type CommandReaper, type ProcessRow, type ReapResult } from './command-reaper'

export type CwdOf = (pid: number) => Promise<string | undefined>

const LSOF_TIMEOUT_MS = 5_000

const log = logger('codex/reaper')

const execFileAsync = promisify(execFile)

export const lsofCwd: CwdOf = async (pid) => {
  try {
    const args = ['-a', '-p', String(pid), '-d', 'cwd', '-Fn']
    const { stdout } = await execFileAsync('lsof', args, { timeout: LSOF_TIMEOUT_MS, env: { ...process.env, LC_ALL: 'C' } })
    return stdout.split('\n').find((line) => line.startsWith('n'))?.slice(1)
  } catch {
    return undefined
  }
}

export async function reapOrphans(reaper: Pick<CommandReaper, 'rows' | 'scanOf'>, targets: ReapTarget[], cwdOf: CwdOf = lsofCwd): Promise<ReapResult> {
  if (!targets.length) return { killedPgids: [], reaped: [], unmatched: [] }
  const sinceMs = Math.min(...targets.map((t) => t.startedAtMs)) - START_TIE_BREAK_MS
  const leaders = (await reaper.rows()).filter((r) => isOrphanLeader(r, sinceMs) && runsAnyOf(r, targets))
  const cwds = await Promise.all(leaders.map((r) => cwdOf(r.pid)))
  const killedPgids: number[] = []
  const reaped: ReapTarget[] = []
  for (const [dir, own] of await byResolvedCwd(targets)) {
    const sole = soleLeaders(own, leaders.filter((_, i) => cwds[i] === dir))
    const here = [...new Set(sole.values())]
    const result = await reaper.scanOf(here).reap([...sole.keys()], own.filter((t) => !sole.has(t)))
    for (const row of here.filter((r) => result.killedPgids.includes(r.pgid))) logKill(row)
    killedPgids.push(...result.killedPgids)
    reaped.push(...result.reaped)
  }
  return { killedPgids, reaped, unmatched: targets.filter((t) => !reaped.includes(t)) }
}

function isOrphanLeader(row: ProcessRow, sinceMs: number): boolean {
  return row.ppid === 1 && row.pid === row.pgid && row.startedAtMs >= sinceMs && !isCodeModeHost(row.command)
}

function soleLeaders(targets: ReapTarget[], leaders: ProcessRow[]): Map<ReapTarget, ProcessRow> {
  const sole = new Map<ReapTarget, ProcessRow>()
  for (const target of targets) {
    const hits = leaders.filter((r) => runsAnyOf(r, [target]))
    const near = hits.length > 1 ? hits.filter((r) => Math.abs(r.startedAtMs - target.startedAtMs) <= START_TIE_BREAK_MS) : hits
    if (near.length === 1) sole.set(target, near[0]!)
    else if (hits.length) log.info(`an orphan matches ${hits.length} process groups ambiguously: never killed`, target.command)
  }
  return sole
}

async function byResolvedCwd(targets: ReapTarget[]): Promise<Map<string, ReapTarget[]>> {
  const groups = new Map<string, ReapTarget[]>()
  for (const target of targets) {
    const dir = target.cwd === undefined ? undefined : await realpath(target.cwd).catch(() => undefined)
    if (dir === undefined) log.info('an orphan has no resolvable cwd: never killed', target.command, target.cwd ?? 'none')
    else groups.set(dir, [...(groups.get(dir) ?? []), target])
  }
  return groups
}

function logKill(row: ProcessRow): void {
  log.warn(`reaped an orphan (pid ${row.pid}, pgid ${row.pgid}, started ${new Date(row.startedAtMs).toISOString()}):`, row.command)
}
