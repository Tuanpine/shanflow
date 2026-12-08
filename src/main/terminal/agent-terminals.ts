// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { OpenTerminalResult } from '@shared/protocol'
import type { AgentTerminal, SessionStore, TerminalRefusal, TerminalRun, TerminalsPort, TerminalText } from '../ports'
import { watchFor } from './line-watch'
import { OUTPUT_QUIET_MS, awaitCompletion, type RunStart } from './run-completion'
import { terminalHome } from './terminal-home'
import type { ScreenPin } from './screen-mirror'
import type { TerminalEntry, TerminalHost, TerminalManager } from './terminal-manager'
import { parseCursor } from './terminal-text'
import { endsLine } from './typing-guard'

function stateOf(e: TerminalEntry, now: number, agentRun: boolean): AgentTerminal['state'] {
  if (e.exit) return 'exited'
  if (agentRun) return 'running'
  if (e.marks.tracked) return e.marks.running ? 'running' : 'idle'
  const foreground = e.pty.busy()
  if (foreground !== undefined) return foreground ? 'running' : 'idle'
  return e.out.printedWithin(OUTPUT_QUIET_MS, now) ? 'running' : 'quiet'
}

const ECHO_MS = 1000

function userTyping(e: TerminalEntry, now: number): boolean {
  const typed = e.marks.typed()
  if (typed === undefined) return e.typing
  return typed !== '' || (e.typing && now - e.keyedAt < ECHO_MS)
}

function refusalToType(e: TerminalEntry, agentRun: boolean): TerminalRefusal | undefined {
  const now = Date.now()
  const state = stateOf(e, now, agentRun)
  if (state === 'exited') return 'exited'
  if (state === 'running') return 'busy'
  return userTyping(e, now) ? 'user-typing' : undefined
}

function runResult(e: TerminalEntry, start: RunStart & { line: ScreenPin }, finished: boolean): TerminalRun {
  const { marks, screen } = e
  const prompt = { row: start.line.pos().row, col: 0 }
  const last = marks.finished > start.finished ? marks.last : undefined
  if (finished && marks.tracked && last) {
    const output = screen.excerpt(last.start ?? prompt, last.end)
    return { output, finished, ...(last.exitCode !== undefined && { exitCode: last.exitCode }) }
  }
  const began = marks.started > start.started ? marks.start : undefined
  const output = screen.excerpt(began ?? prompt)
  if (!e.exit) return { output, finished }
  const { code } = e.exit
  return { output, finished: true, closed: true, ...(typeof code === 'number' && { exitCode: code }) }
}

export class AgentTerminals implements TerminalsPort {
  private readonly runs = new Map<TerminalEntry, string>()

  public constructor(
    private readonly terminals: TerminalManager,
    private readonly sessions: Pick<SessionStore, 'getSession'>,
    private readonly host: Pick<TerminalHost, 'emit'>
  ) {}


  public list(sessionId: string): Promise<AgentTerminal[]> {
    const projectId = this.projectOf(sessionId)
    const entries = projectId === undefined ? [] : this.terminals.entries(projectId)
    return Promise.all(entries.map(([id, e]) => this.describe(id, e)))
  }

  public async get(sessionId: string, terminalId: string): Promise<AgentTerminal | undefined> {
    const e = this.entry(sessionId, terminalId)
    return e && this.describe(terminalId, e)
  }

  public read(sessionId: string, terminalId: string, opts: { lines: number; since?: string }): TerminalText | TerminalRefusal {
    const e = this.entry(sessionId, terminalId)
    return e ? e.screen.read(opts.lines, parseCursor(opts.since)) : 'not-found'
  }

  public async waitFor(
    sessionId: string,
    terminalId: string,
    pattern: RegExp,
    opts: { since?: string; timeoutMs: number; signal: AbortSignal }
  ): Promise<{ matched: boolean; output: TerminalText } | TerminalRefusal> {
    const e = this.entry(sessionId, terminalId)
    return e ? watchFor(e, pattern, parseCursor(opts.since), opts) : 'not-found'
  }

  public async run(
    sessionId: string,
    terminalId: string,
    command: string,
    opts: { timeoutMs: number; signal: AbortSignal }
  ): Promise<TerminalRun | TerminalRefusal> {
    const e = this.entry(sessionId, terminalId)
    if (!e) return 'not-found'
    const refusal = refusalToType(e, this.runs.has(e))
    if (refusal) return refusal
    const line = e.screen.pin(e.screen.cursor())
    const start = { at: Date.now(), started: e.marks.started, finished: e.marks.finished, line }
    this.runs.set(e, command)
    try {
      e.pty.write(`${command}\r`)
      const finished = await awaitCompletion(e, start, opts)
      await e.screen.settled()
      return runResult(e, start, finished)
    } finally {
      this.runs.delete(e)
      line.dispose()
    }
  }

  public sendKeys(sessionId: string, terminalId: string, data: string): TerminalRefusal | undefined {
    const e = this.entry(sessionId, terminalId)
    if (!e) return 'not-found'
    if (e.exit) return 'exited'
    e.pty.write(data)
    if (endsLine(data)) e.typing = false
    return undefined
  }

  public show(sessionId: string, terminalId: string): void {
    if (this.entry(sessionId, terminalId)) this.host.emit({ terminalId, kind: 'reveal', sessionId })
  }

  public open(sessionId: string, name?: string): OpenTerminalResult {
    const home = terminalHome(this.sessions, sessionId)
    return home ? this.terminals.openForAgent(home, sessionId, name) : { unavailable: true, reason: 'session-not-found' }
  }

  private projectOf(sessionId: string): string | undefined {
    return this.sessions.getSession(sessionId)?.projectId
  }

  private entry(sessionId: string, terminalId: string): TerminalEntry | undefined {
    const projectId = this.projectOf(sessionId)
    return projectId === undefined ? undefined : this.terminals.entry(projectId, terminalId)
  }

  private async describe(terminalId: string, e: TerminalEntry): Promise<AgentTerminal> {
    const state = stateOf(e, Date.now(), this.runs.has(e))
    const command =
      state === 'running' ? (e.marks.command ?? this.runs.get(e) ?? (await this.terminals.foregroundCommand(terminalId))) : undefined
    return {
      terminalId,
      name: e.name,
      cwd: e.cwd,
      ...(e.worktree && { worktree: e.worktree }),
      state,
      ...(command && { command }),
      ...(e.exit && { exitCode: e.exit.code }),
      openedByAgent: e.openedByAgent,
      tracked: e.marks.tracked
    }
  }
}
