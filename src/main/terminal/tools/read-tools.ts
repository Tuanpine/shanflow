// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { z } from 'zod'
import type { AgentTerminal } from '../../ports'
import { terminalTool, type TerminalCall } from './context'
import { DESCRIPTION, PARAM, TITLE } from './descriptions'
import { clip, refusalError } from './errors'
import { screen, terminalLine } from './format'
import { TERMINAL_ID, terminalOf } from './lookup'
import { waitPattern } from './wait-pattern'

const DEFAULT_LINES = 100
const DEFAULT_WAIT_S = 30
const PATTERN_CHARS = 120

export const listTerminals = terminalTool({
  name: 'list_terminals',
  description: DESCRIPTION.list_terminals,
  shape: {},
  annotations: { title: TITLE.list_terminals, readOnlyHint: true, openWorldHint: false },
  run: async (call) => {
    const terms = await call.port.list(call.sessionId)
    if (terms.length === 0) return 'No terminals are open in this conversation. Open one with open_terminal.'
    return terms.map(terminalLine).join('\n')
  }
})

interface WaitInput {
  wait_for: string
  since?: string | undefined
  timeout_seconds?: number | undefined
  lines: number
}

async function waitFor(call: TerminalCall, term: AgentTerminal, input: WaitInput): Promise<string> {
  const pattern = waitPattern(input.wait_for)
  const seconds = input.timeout_seconds ?? DEFAULT_WAIT_S
  const got = await call.port.waitFor(call.sessionId, term.terminalId, pattern, {
    ...(input.since !== undefined ? { since: input.since } : {}),
    timeoutMs: seconds * 1000,
    signal: call.signal
  })
  if (typeof got === 'string') throw refusalError(got, term)
  const shown = `/${clip(input.wait_for, PATTERN_CHARS)}/`
  const head = got.matched ? `Matched ${shown}.` : `No new line matched ${shown} within ${seconds}s.`
  return `${head}\n\n${screen(got.output, input.lines)}`
}

export const readTerminal = terminalTool({
  name: 'read_terminal',
  description: DESCRIPTION.read_terminal,
  shape: {
    terminal_id: TERMINAL_ID,
    lines: z.number().int().min(1).max(200).optional().describe(PARAM.lines),
    since: z.string().optional().describe(PARAM.since),
    wait_for: z.string().optional().describe(PARAM.waitFor),
    timeout_seconds: z.number().int().min(1).max(300).optional().describe(PARAM.readTimeout)
  },
  annotations: { title: TITLE.read_terminal, readOnlyHint: true, openWorldHint: false },
  run: async (call, input) => {
    const term = await terminalOf(call, input.terminal_id)
    const lines = input.lines ?? DEFAULT_LINES
    if (input.wait_for !== undefined) return waitFor(call, term, { ...input, wait_for: input.wait_for, lines })
    const out = call.port.read(call.sessionId, term.terminalId, {
      lines,
      ...(input.since !== undefined ? { since: input.since } : {})
    })
    if (typeof out === 'string') throw refusalError(out, term)
    return screen(out, lines)
  }
})
