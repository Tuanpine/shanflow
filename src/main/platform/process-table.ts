// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

export interface ProcessRow {
  pid: number
  ppid: number
  pgid: number
  startedAtMs: number
  command: string
}

export interface ProcessTable {
  list(): Promise<ProcessRow[]>
  cwdOf?: ((pid: number) => Promise<string | undefined>) | undefined
}

const PS_ARGS = ['-A', '-o', 'pid=,ppid=,pgid=,lstart=,command=']
const PS_ROW = /^\s*(\d+)\s+(\d+)\s+(\d+)\s+(\w{3}\s+\w{3}\s+\d{1,2}\s+\d{1,2}:\d{2}:\d{2}\s+\d{4})\s+(.*)$/
const CIM_SCRIPT =
  "Get-CimInstance Win32_Process | Where-Object CreationDate | ForEach-Object { \"$($_.ProcessId)`t$($_.ParentProcessId)`t$($_.CreationDate.ToUniversalTime().ToString('o'))`t$($_.CommandLine)\" }"
const MAX_BUFFER = 16 * 1024 * 1024

const execFileAsync = promisify(execFile)

export const psProcessTable: ProcessTable = { list: () => (process.platform === 'win32' ? listWindows() : listProcesses()) }

async function listProcesses(): Promise<ProcessRow[]> {
  const { stdout } = await execFileAsync('/bin/ps', PS_ARGS, {
    env: { ...process.env, LC_ALL: 'C' },
    maxBuffer: MAX_BUFFER
  })
  return stdout.split('\n').flatMap(parseRow)
}

async function listWindows(): Promise<ProcessRow[]> {
  const { stdout } = await execFileAsync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', CIM_SCRIPT], {
    windowsHide: true,
    maxBuffer: MAX_BUFFER
  })
  return parseWindowsRows(stdout)
}

function parseRow(line: string): ProcessRow[] {
  const m = PS_ROW.exec(line)
  const startedAtMs = m ? Date.parse(m[4] ?? '') : NaN
  if (!m || Number.isNaN(startedAtMs)) return []
  return [{ pid: Number(m[1]), ppid: Number(m[2]), pgid: Number(m[3]), startedAtMs, command: m[5] ?? '' }]
}

export function parseWindowsRows(stdout: string): ProcessRow[] {
  return stdout.split(/\r?\n/).flatMap((line) => {
    const [pid, ppid, start, ...command] = line.split('\t')
    const startedAtMs = Date.parse(start ?? '')
    if (!/^\d+$/.test(pid ?? '') || !/^\d+$/.test(ppid ?? '') || Number.isNaN(startedAtMs)) return []
    return [{ pid: Number(pid), ppid: Number(ppid), pgid: Number(pid), startedAtMs, command: command.join('\t') }]
  })
}
