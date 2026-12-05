// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { OpenTerminalResult } from '@shared/protocol'
import type { AgentTerminal, TerminalRefusal } from '../../ports'

export type TerminalErrorClass =
  | 'bad_input'
  | 'not_found'
  | 'exited'
  | 'busy'
  | 'user_typing'
  | 'at_prompt'
  | 'plan_mode'
  | 'denied_by_rule'
  | 'user_declined'
  | 'open_failed'
  | 'stopped'

export class TerminalToolError extends Error {
  public constructor(
    public readonly errorClass: TerminalErrorClass,
    text: string
  ) {
    super(text)
    this.name = 'TerminalToolError'
  }
}

const fail = (errorClass: TerminalErrorClass, text: string): TerminalToolError => new TerminalToolError(errorClass, text)

const COMMAND_CHARS = 120

export function clip(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max)}…` : text
}

const exitNote = (term: AgentTerminal): string => (typeof term.exitCode === 'number' ? ` (exit ${term.exitCode})` : '')

type Unavailable = Extract<OpenTerminalResult, { unavailable: true }>['reason']

const OPEN_FAILED: Record<Unavailable, string> = {
  'no-pty': "Terminals aren't available in this app.",
  'session-not-found': 'Terminals are not available right now.',
  limit:
    'This conversation already has as many open terminals as it can. Use one of them (list_terminals), or ask the user to close one.',
  'spawn-failed': "The shell didn't start."
}

export const terminalError = {
  badInput: (text: string) => fail('bad_input', text),
  notOneLine: () =>
    fail(
      'bad_input',
      'command must be one line with no control characters. Run one command at a time; send keys such as Ctrl+C with send_keys.'
    ),
  notFound: (terminalId: string) =>
    fail('not_found', `There is no terminal ${clip(terminalId, 40)} in this conversation. Call list_terminals to see its terminals.`),
  exited: (term: AgentTerminal) =>
    fail('exited', `"${term.name}" has exited${exitNote(term)}. Open a new terminal with open_terminal.`),
  busy: (term: AgentTerminal) => {
    const what = term.command ? ` (${clip(term.command, COMMAND_CHARS)})` : ''
    return fail(
      'busy',
      `A command is already running in "${term.name}"${what}. Use send_keys to interact with it, or read_terminal to follow it.`
    )
  },
  userTyping: (term: AgentTerminal) => fail('user_typing', `The user is typing in "${term.name}" — try again in a moment.`),
  atPrompt: (term: AgentTerminal) =>
    fail('at_prompt', `"${term.name}" is at its shell prompt, where Enter would run a command: use run_in_terminal for that.`),
  planMode: () =>
    fail(
      'plan_mode',
      "Plan mode is on, so terminals are read-only: list_terminals and read_terminal work; run_in_terminal, send_keys and open_terminal don't."
    ),
  deniedByRule: (rule: string) => fail('denied_by_rule', `Your settings deny this command (${rule}).`),
  declined: () => fail('user_declined', 'The user declined.'),
  openFailed: (reason: Unavailable) => fail('open_failed', OPEN_FAILED[reason]),
  stopped: () => fail('stopped', 'Stopped.')
}

export function refusalError(refusal: TerminalRefusal, term: AgentTerminal): TerminalToolError {
  if (refusal === 'not-found') return terminalError.notFound(term.terminalId)
  if (refusal === 'exited') return terminalError.exited(term)
  return refusal === 'busy' ? terminalError.busy(term) : terminalError.userTyping(term)
}
