// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { TERMINAL_TOOL_PREFIX as PREFIX } from '@shared/tool-kind'
import { KEY_NAMES, keysLabel, type KeyName } from './tools/keys'

type Input = Record<string, unknown>

const MAX_TITLE = 60
const MAX_COMMAND = 44

export function isTerminalTool(toolName: string): boolean {
  return toolName.startsWith(PREFIX)
}

const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : '')

const clip = (s: string, max: number): string => (s.length > max ? `${s.slice(0, max - 1)}…` : s)

const isKey = (k: unknown): k is KeyName => (KEY_NAMES as readonly unknown[]).includes(k)

const keysRow = (i: Input): string =>
  keysLabel(typeof i.text === 'string' ? i.text : undefined, Array.isArray(i.keys) ? i.keys.filter(isKey) : undefined)

let nameOf: (terminalId: string) => string | undefined = () => undefined

export function nameTerminalRows(lookup: (terminalId: string) => string | undefined): void {
  nameOf = lookup
}

const terminal = (i: Input): string => {
  const id = str(i.terminal_id)
  return nameOf(id) ?? id
}

const ROWS: Record<string, (i: Input) => string> = {
  list_terminals: () => 'Terminals',
  read_terminal: (i) => (str(i.wait_for) ? `${terminal(i)} · waiting for /${str(i.wait_for)}/` : terminal(i)),
  run_in_terminal: (i) => `${clip(str(i.command), MAX_COMMAND)} · ${terminal(i)}`,
  send_keys: keysRow,
  open_terminal: (i) => str(i.name) || 'new terminal'
}

export function terminalSubtitle(toolName: string, input: Input): string | undefined {
  if (!isTerminalTool(toolName)) return undefined
  const row = ROWS[toolName.slice(PREFIX.length)]
  return row && clip(row(input), MAX_TITLE)
}

export function terminalDetail(toolName: string, input: Input): string | undefined {
  if (!isTerminalTool(toolName)) return undefined
  return toolName === `${PREFIX}run_in_terminal` ? str(input.command) : ''
}
