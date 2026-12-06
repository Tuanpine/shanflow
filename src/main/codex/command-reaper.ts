// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { basename } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { logger } from '../platform/logger'
import type { ProcessRow, ProcessTable } from '../platform/process-table'
import { unwrapShell } from './cards'
import type { ReapTarget } from './command-ledger'

export { psProcessTable, type ProcessRow, type ProcessTable } from '../platform/process-table'

export interface ReapResult {
  killedPgids: number[]
  reaped: ReapTarget[]
  unmatched: ReapTarget[]
}

export type GroupSignal = (pgid: number, sig: NodeJS.Signals | 0) => void

interface LedgerEntry {
  target: ReapTarget
  forms: Set<string>
  own: boolean
}

const log = logger('codex/reaper')

const SIGKILL_AFTER_MS = 500
export const START_TIE_BREAK_MS = 2_000
const CODE_MODE_HOST = 'codex-code-mode-host'
const SANDBOX_EXEC = /^(?:\S*\/)?sandbox-exec\s.*?\s--\s(.+)$/
const signalGroup: GroupSignal = (pgid, sig) => {
  process.kill(-pgid, sig)
}

export class CommandReaper {
  public constructor(
    public readonly table: ProcessTable,
    private readonly signal: GroupSignal = signalGroup,
    private readonly platform: NodeJS.Platform = process.platform
  ) {}

  public async reap(serverPid: number, targets: ReapTarget[], others: ReapTarget[]): Promise<ReapResult> {
    if (!targets.length) return { killedPgids: [], reaped: [], unmatched: [] }
    if (this.platform === 'win32') return { killedPgids: [], reaped: [], unmatched: [...targets] }
    return (await this.scan(serverPid)).reap(targets, others)
  }

  public async scan(serverPid: number): Promise<ProcessScan> {
    return this.scanOf(candidateLeaders(await this.rows(), serverPid))
  }

  public async endAll(serverPid: number): Promise<void> {
    await (await this.scan(serverPid)).killAll()
  }

  public scanOf(leaders: ProcessRow[]): ProcessScan {
    return new ProcessScan(leaders, (pgids) => this.kill(pgids))
  }

  public async rows(): Promise<ProcessRow[]> {
    if (this.platform === 'win32') return []
    try {
      return await this.table.list()
    } catch (err) {
      log.warn(`process table unavailable: ${err instanceof Error ? err.message : String(err)}`)
      return []
    }
  }

  private async kill(pgids: number[]): Promise<void> {
    if (!pgids.length) return
    for (const pgid of pgids) this.send(pgid, 'SIGTERM')
    await sleep(SIGKILL_AFTER_MS)
    for (const pgid of pgids) if (this.alive(pgid)) this.send(pgid, 'SIGKILL')
  }

  private alive(pgid: number): boolean {
    try {
      this.signal(pgid, 0)
      return true
    } catch {
      return false
    }
  }

  private send(pgid: number, sig: NodeJS.Signals): void {
    try {
      this.signal(pgid, sig)
      log.info(`${sig} → process group ${pgid}`)
    } catch (err) {
      log.debug(`${sig} → process group ${pgid}: ${err instanceof Error ? err.message : String(err)}`)
    }
  }
}

export class ProcessScan {
  public constructor(
    private readonly leaders: ProcessRow[],
    private readonly kill: (pgids: number[]) => Promise<void>
  ) {}

  public hasUnclaimed(claimed: ReapTarget[], sinceMs: number): boolean {
    const forms = claimed.map(commandForms)
    return this.leaders.some((row) => row.startedAtMs >= sinceMs && !forms.some((f) => matches(rowCommand(row.command), f)))
  }

  public async killAll(): Promise<number[]> {
    const pgids = [...new Set(this.leaders.map((row) => row.pgid))]
    await this.kill(pgids)
    return pgids
  }

  public async reap(targets: ReapTarget[], others: ReapTarget[]): Promise<ReapResult> {
    if (!targets.length) return { killedPgids: [], reaped: [], unmatched: [] }
    const owned = assignLeaders(this.leaders, targets, others)
    const reaped = targets.filter((t) => owned.has(t))
    const killedPgids = [...new Set(reaped.flatMap((t) => owned.get(t) ?? []).map((row) => row.pgid))]
    await this.kill(killedPgids)
    return { killedPgids, reaped, unmatched: targets.filter((t) => !owned.has(t)) }
  }
}

function candidateLeaders(rows: ProcessRow[], serverPid: number): ProcessRow[] {
  const serverGroup = rows.find((r) => r.pid === serverPid)?.pgid
  return descendantsOf(rows, serverPid).filter(
    (r) => r.pid === r.pgid && r.pgid > 1 && r.pgid !== serverGroup && !isCodeModeHost(r.command)
  )
}

function descendantsOf(rows: ProcessRow[], rootPid: number): ProcessRow[] {
  const children = new Map<number, ProcessRow[]>()
  for (const row of rows) {
    const siblings = children.get(row.ppid)
    if (siblings) siblings.push(row)
    else children.set(row.ppid, [row])
  }
  const found: ProcessRow[] = []
  const seen = new Set<number>([rootPid])
  const queue = [rootPid]
  for (let pid = queue.shift(); pid !== undefined; pid = queue.shift()) {
    for (const child of (children.get(pid) ?? []).filter((c) => !seen.has(c.pid))) {
      seen.add(child.pid)
      found.push(child)
      queue.push(child.pid)
    }
  }
  return found
}

function assignLeaders(leaders: ProcessRow[], targets: ReapTarget[], others: ReapTarget[]): Map<ReapTarget, ProcessRow[]> {
  const entries: LedgerEntry[] = [
    ...targets.map((target) => ({ target, forms: commandForms(target), own: true })),
    ...others.map((target) => ({ target, forms: commandForms(target), own: false }))
  ]
  const owned = new Map<ReapTarget, ProcessRow[]>()
  for (const row of leaders) {
    const command = rowCommand(row.command)
    const hits = entries.filter((e) => matches(command, e.forms))
    const owner = hits.length === 1 ? hits[0] : nearestStart(row, hits)
    if (hits.length && !owner) log.info(`process group ${row.pgid} matches ${hits.length} commands ambiguously: never killed`)
    if (owner?.own) owned.set(owner.target, [...(owned.get(owner.target) ?? []), row])
  }
  return owned
}

function nearestStart(row: ProcessRow, hits: LedgerEntry[]): LedgerEntry | undefined {
  const near = hits.filter((e) => Math.abs(e.target.startedAtMs - row.startedAtMs) <= START_TIE_BREAK_MS)
  return near.length === 1 ? near[0] : undefined
}

function matches(command: string, forms: Set<string>): boolean {
  if (forms.has(command)) return true
  return [...forms].some((form) => command.endsWith(` -c ${form}`) || command.endsWith(` -lc ${form}`))
}

function commandForms(target: ReapTarget): Set<string> {
  return new Set([target.command, unwrapShell(target.command), ...target.actions].map(normalize).filter(Boolean))
}

function rowCommand(command: string): string {
  const normalized = normalize(command)
  return SANDBOX_EXEC.exec(normalized)?.[1] ?? normalized
}

function normalize(command: string): string {
  return command.replace(/['"]/g, '').replace(/\s+/g, ' ').trim()
}

export function runsAnyOf(row: ProcessRow, targets: ReapTarget[]): boolean {
  const command = rowCommand(row.command)
  return targets.some((t) => matches(command, commandForms(t)))
}

export function isCodeModeHost(command: string): boolean {
  return basename(command.trim().split(/\s+/)[0] ?? '').startsWith(CODE_MODE_HOST)
}
