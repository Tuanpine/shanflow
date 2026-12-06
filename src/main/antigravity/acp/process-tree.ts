// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ProcessRow, ProcessTable } from '../../platform/process-table'

const rowKey = (row: ProcessRow): string => `${row.pid}:${row.startedAtMs}`
const floorToSecond = (ms: number): number => Math.floor(ms / 1000) * 1000

export class ProcessTree {
  private known: Promise<Set<string>> = Promise.resolve(new Set())
  private since = 0

  public constructor(
    private readonly table: ProcessTable,
    private readonly rootPid: number,
    private readonly now: () => number = Date.now
  ) {}

  public async descendants(): Promise<ProcessRow[]> {
    return descendantsOf(await this.table.list(), this.rootPid)
  }

  public baseline(): Promise<void> {
    const at = this.now()
    this.since = floorToSecond(at)
    const read = this.descendants().then((rows) => new Set(rows.filter((r) => r.startedAtMs < at).map(rowKey)))
    this.known = read.catch(() => new Set<string>())
    return read.then(() => undefined)
  }

  public async survivors(mcpCommands: readonly string[]): Promise<ProcessRow[]> {
    const known = await this.known
    const rows = await this.descendants()
    const spared = new Set<number>()
    for (const row of rows) {
      if (spared.has(row.ppid) || mcpCommands.some((c) => row.command.includes(c))) spared.add(row.pid)
    }
    return rows.filter((r) => !known.has(rowKey(r)) && r.startedAtMs >= this.since && !spared.has(r.pid))
  }
}

function descendantsOf(rows: readonly ProcessRow[], rootPid: number): ProcessRow[] {
  const byParent = new Map<number, ProcessRow[]>()
  for (const row of rows) byParent.set(row.ppid, [...(byParent.get(row.ppid) ?? []), row])
  const out: ProcessRow[] = []
  const queue = [rootPid]
  for (let pid = queue.shift(); pid !== undefined; pid = queue.shift()) {
    for (const child of byParent.get(pid) ?? []) {
      out.push(child)
      queue.push(child.pid)
    }
  }
  return out
}
