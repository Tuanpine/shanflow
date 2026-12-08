// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentTerminal, TerminalRun, TerminalText } from '../../ports'
import { MAX_TEXT_LINES } from '../terminal-text'
import { clip } from './errors'

const COMMAND_CHARS = 80

const plural = (n: number, word: string): string => `${n} ${word}${n === 1 ? '' : 's'}`

export function outputBody(out: TerminalText, maxLines = MAX_TEXT_LINES): string {
  const lines = out.text.replace(/\n+$/, '').split('\n')
  const kept = lines.slice(-maxLines)
  const omitted = out.omitted + lines.length - kept.length
  const note = omitted > 0 ? `(${plural(omitted, 'earlier line')} left out)\n` : ''
  return `${note}${kept.join('\n') || '(no output)'}`
}

export function screen(out: TerminalText, maxLines?: number): string {
  return `${outputBody(out, maxLines)}\ncursor: ${out.cursor}`
}

function runStatus(run: TerminalRun, seconds: number): string {
  const code = run.exitCode !== undefined ? ` (exit ${run.exitCode})` : ''
  if (run.closed) return `the terminal's shell ended${code}`
  if (!run.finished) return `still running after ${seconds}s — use read_terminal to follow it`
  return code ? `exit ${run.exitCode}` : 'finished'
}

export function runReport(run: TerminalRun, seconds: number): string {
  return `${outputBody(run.output)}\n\n${runStatus(run, seconds)}\ncursor: ${run.output.cursor}`
}

function stateOf(term: AgentTerminal): string {
  if (term.state === 'exited') return typeof term.exitCode === 'number' ? `exited ${term.exitCode}` : 'exited'
  if (term.state === 'running' && term.command) return `running "${clip(term.command, COMMAND_CHARS)}"`
  return term.state
}

export function terminalLine(term: AgentTerminal): string {
  const opened = term.openedByAgent ? ', opened by the agent' : ''
  const worktree = term.worktree ? ` (worktree "${term.worktree}")` : ''
  return `${term.terminalId} "${term.name}" in ${term.cwd}${worktree}: ${stateOf(term)}${opened}`
}
