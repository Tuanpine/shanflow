// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { OpenTerminalResult } from '@shared/protocol'

export interface AgentTerminal {
  terminalId: string
  name: string
  cwd: string
  worktree?: string
  state: 'running' | 'idle' | 'quiet' | 'exited'
  command?: string
  exitCode?: number | null
  openedByAgent: boolean
  tracked: boolean
}

export interface TerminalText {
  text: string
  cursor: string
  omitted: number
}

export interface TerminalRun {
  output: TerminalText
  finished: boolean
  closed?: true
  exitCode?: number
}

export type TerminalRefusal = 'not-found' | 'exited' | 'busy' | 'user-typing'

export interface TerminalsPort {
  list(sessionId: string): Promise<AgentTerminal[]>
  get(sessionId: string, terminalId: string): Promise<AgentTerminal | undefined>
  read(sessionId: string, terminalId: string, opts: { lines: number; since?: string }): TerminalText | TerminalRefusal
  waitFor(
    sessionId: string,
    terminalId: string,
    pattern: RegExp,
    opts: { since?: string; timeoutMs: number; signal: AbortSignal }
  ): Promise<{ matched: boolean; output: TerminalText } | TerminalRefusal>
  run(
    sessionId: string,
    terminalId: string,
    command: string,
    opts: { timeoutMs: number; signal: AbortSignal }
  ): Promise<TerminalRun | TerminalRefusal>
  sendKeys(sessionId: string, terminalId: string, data: string): TerminalRefusal | undefined
  open(sessionId: string, name?: string): OpenTerminalResult
  show(sessionId: string, terminalId: string): void
}
