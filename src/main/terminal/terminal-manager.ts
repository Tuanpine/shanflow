// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { basename } from 'path'
import type { OpenTerminalResult, TerminalBacklog, TerminalInfo, TerminalSnapshot } from '../../shared/protocol'
import { excerptTerminal } from '../../shared/terminal-output'
import type { Pty, PtyCommand, PtyProcess } from '../ports'
import { logger } from '../platform/logger'
import { parsePtyInput } from './pty-input'
import { ScreenMirror } from './screen-mirror'
import { ShellMarks } from './shell-marks'
import { TerminalOutput, type TerminalHost } from './terminal-output'
import { typingAfter } from './typing-guard'
import { busyShells, type BusyShell } from './busy-shells'
import type { CommandEnd, TerminalEntry } from './terminal-entry'

export type { TerminalHost }
export type { TerminalEntry, CommandEnd } from './terminal-entry'

const tlog = logger('terminal')

const MAX_LIVE_PER_SESSION = 3
const POLL_MS = 1000
const QUIET_MS = 5000
const AGENT_GRID = { cols: 120, rows: 30 }

export class TerminalManager {
  private readonly terminals = new Map<string, TerminalEntry>()
  private seq = 0
  private poll: NodeJS.Timeout | null = null

  public constructor(
    private readonly pty: Pty,
    private readonly host: TerminalHost
  ) {}

  public open(sessionId: string, cwd: string, cols: number, rows: number): OpenTerminalResult {
    return this.spawn(sessionId, cwd, { cols, rows })
  }

  public openForAgent(sessionId: string, cwd: string, name?: string): OpenTerminalResult {
    const res = this.spawn(sessionId, cwd, AGENT_GRID, { agent: name?.trim() || undefined })
    const entry = 'terminalId' in res && this.terminals.get(res.terminalId)
    if (entry) this.host.emit({ terminalId: res.terminalId, kind: 'opened', info: this.info(res.terminalId, entry) })
    return res
  }

  public runCommand(
    owner: string,
    cwd: string,
    grid: { cols: number; rows: number },
    run: { command: PtyCommand; onEnd?: (end: CommandEnd) => void }
  ): OpenTerminalResult {
    return this.spawn(owner, cwd, grid, { command: run.command, onEnd: run.onEnd })
  }

  private spawn(
    sessionId: string,
    cwd: string,
    grid: { cols: number; rows: number },
    by?: { agent: string | undefined } | { command: PtyCommand; onEnd: ((end: CommandEnd) => void) | undefined }
  ): OpenTerminalResult {
    const agent = by && 'agent' in by ? { name: by.agent } : undefined
    const command = by && 'command' in by ? by.command : undefined
    const onEnd = by && 'command' in by ? by.onEnd : undefined
    if (!this.pty.available) return { unavailable: true, reason: 'no-pty' }
    if (this.live(sessionId).length >= MAX_LIVE_PER_SESSION) return { unavailable: true, reason: 'limit' }
    let proc: PtyProcess
    try {
      proc = this.pty.spawn({ cwd, ...grid, ...(command && { command }) })
    } catch (e) {
      tlog.error(`${command ? command.file : 'shell'} failed to start in ${cwd}: ${e instanceof Error ? e.message : e}`)
      return { unavailable: true, reason: 'spawn-failed' }
    }
    const terminalId = command ? `${sessionId}-${++this.seq}` : `term-${++this.seq}`
    const screen = new ScreenMirror(grid.cols, grid.rows)
    const entry: TerminalEntry = {
      pty: proc,
      out: new TerminalOutput(terminalId, proc, this.host),
      screen,
      marks: new ShellMarks(screen, () => this.refresh(terminalId, entry)),
      sessionId,
      cwd,
      openedByAgent: agent !== undefined,
      name: agent?.name ?? this.defaultName(sessionId, cwd),
      busy: false,
      tracked: false,
      typing: false,
      keyedAt: 0
    }
    this.terminals.set(terminalId, entry)
    proc.onData((data) => {
      entry.out.push(data)
      entry.screen.write(data)
    })
    proc.onExit((code) => {
      const closed = this.terminals.get(terminalId) !== entry
      this.exited(terminalId, entry, code)
      onEnd?.({ code, closed })
    })
    this.startPolling()
    this.host.roster?.(sessionId)
    return { terminalId }
  }

  private exited(terminalId: string, entry: TerminalEntry, code: number | null): void {
    if (this.terminals.get(terminalId) !== entry) return
    entry.out.flush()
    entry.out.dispose()
    entry.exit = { code }
    entry.busy = false
    this.host.emit({ terminalId, kind: 'exit', exitCode: code })
    entry.screen.changed()
  }

  private defaultName(sessionId: string, cwd: string): string {
    const base = basename(cwd) || 'shell'
    const taken = new Set(this.list(sessionId).map((t) => t.name))
    if (!taken.has(base)) return base
    let n = 2
    while (taken.has(`${base} · ${n}`)) n++
    return `${base} · ${n}`
  }

  private live(sessionId?: string): TerminalEntry[] {
    return [...this.terminals.values()].filter((e) => !e.exit && (sessionId === undefined || e.sessionId === sessionId))
  }

  private startPolling(): void {
    if (this.poll) return
    this.poll = setInterval(() => this.tick(), POLL_MS)
    this.poll.unref?.()
  }

  private stopPolling(): void {
    if (this.poll) clearInterval(this.poll)
    this.poll = null
  }

  private tick(): void {
    const now = Date.now()
    let anyLive = false
    for (const [terminalId, e] of this.terminals) {
      if (e.exit) continue
      anyLive = true
      e.out.checkStall(now)
      this.refresh(terminalId, e, now)
    }
    if (!anyLive) this.stopPolling()
  }

  private refresh(terminalId: string, e: TerminalEntry, now = Date.now()): void {
    if (e.exit) return
    const tracked = e.marks.tracked
    const foreground = tracked ? e.marks.running : e.pty.busy()
    if (foreground) e.typing = false
    const busy = foreground ?? e.out.printedWithin(QUIET_MS, now)
    if (busy === e.busy && tracked === e.tracked) return
    e.busy = busy
    e.tracked = tracked
    this.host.emit({ terminalId, kind: 'state', busy, ...(tracked && { tracked: true as const }) })
  }

  public list(sessionId: string): TerminalInfo[] {
    return this.listWhere((sid) => sid === sessionId)
  }

  public listWhere(ofSession: (sessionId: string) => boolean): TerminalInfo[] {
    const out: TerminalInfo[] = []
    for (const [terminalId, e] of this.terminals) if (ofSession(e.sessionId)) out.push(this.info(terminalId, e))
    return out
  }

  public sessionOf(terminalId: string): string | undefined {
    return this.terminals.get(terminalId)?.sessionId
  }

  public entry(sessionId: string, terminalId: string): TerminalEntry | undefined {
    const e = this.terminals.get(terminalId)
    return e?.sessionId === sessionId ? e : undefined
  }

  public entries(sessionId: string): Array<[string, TerminalEntry]> {
    return [...this.terminals].filter(([, e]) => e.sessionId === sessionId)
  }

  private info(terminalId: string, e: TerminalEntry): TerminalInfo {
    return {
      terminalId,
      sessionId: e.sessionId,
      name: e.name,
      cwd: e.cwd,
      busy: e.busy,
      ...(e.exit && { exit: e.exit }),
      ...(e.openedByAgent && { openedByAgent: true as const }),
      ...(e.marks.tracked && { tracked: true as const })
    }
  }

  public attach(terminalId: string): TerminalBacklog | null {
    return this.terminals.get(terminalId)?.out.attach() ?? null
  }

  public lastLink(terminalId: string): string | null {
    const lines = this.terminals.get(terminalId)?.screen.lines({ row: 0, col: 0 }) ?? []
    return lines.map((l) => l.text).join('\n').match(/https:\/\/[^\s'"<>]+/g)?.at(-1) ?? null
  }

  public snapshot(terminalId: string): TerminalSnapshot | null {
    const e = this.terminals.get(terminalId)
    return e ? { cwd: e.cwd, excerpt: excerptTerminal(e.out.snapshot()) } : null
  }

  public async foregroundCommand(terminalId: string): Promise<string | null> {
    const entry = this.terminals.get(terminalId)
    if (!entry || entry.exit) return null
    return (await entry.pty.foregroundCommand()) ?? null
  }

  public busyCount(): number {
    return this.live().filter((e) => e.busy).length
  }

  public busyShells(): Promise<BusyShell[]> {
    return busyShells(this.terminals)
  }

  public nameOf(terminalId: string): string | undefined {
    return this.terminals.get(terminalId)?.name
  }

  public rename(terminalId: string, name: string): void {
    const entry = this.terminals.get(terminalId)
    const trimmed = name.trim()
    if (!entry || !trimmed) return
    entry.name = trimmed
    this.host.roster?.(entry.sessionId)
  }

  public input(raw: unknown): void {
    const msg = parsePtyInput(raw)
    const entry = msg && this.terminals.get(msg.terminalId)
    if (!msg || !entry || entry.exit) return
    if (msg.kind === 'data') {
      entry.typing = typingAfter(entry.typing, msg.data)
      entry.keyedAt = Date.now()
      entry.pty.write(msg.data)
    } else if (msg.kind === 'resize') {
      entry.pty.resize(msg.cols, msg.rows)
      entry.screen.resize(msg.cols, msg.rows)
    } else entry.out.ack(msg.chars)
  }

  public rendererGone(): void {
    this.detachWhere(() => true)
  }

  public detachWhere(ofSession: (sessionId: string) => boolean): void {
    for (const e of this.terminals.values()) if (ofSession(e.sessionId)) e.out.detach()
  }

  public close(terminalId: string): void {
    const entry = this.terminals.get(terminalId)
    if (!entry) return
    this.terminals.delete(terminalId)
    this.host.roster?.(entry.sessionId)
    const exited = entry.exit
    entry.exit ??= { code: null }
    entry.screen.changed()
    entry.screen.dispose()
    if (exited) return
    entry.out.flush()
    entry.out.dispose()
    entry.pty.kill()
  }

  public closeForSession(sessionId: string): void {
    for (const [id, entry] of this.terminals) if (entry.sessionId === sessionId) this.close(id)
  }

  public disposeAll(): void {
    for (const id of [...this.terminals.keys()]) this.close(id)
    this.stopPolling()
  }
}
