// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { z } from 'zod'
import type { AgentTerminal } from '../../ports'
import { terminalTool, type TerminalCall } from './context'
import { DESCRIPTION, PARAM, TITLE } from './descriptions'
import { refusalError, terminalError } from './errors'
import { screen } from './format'
import { KEY_NAMES, keyBytes, keysLabel } from './keys'
import { liveTerminalOf, settle, TERMINAL_ID } from './lookup'

const SETTLE_MS = 300
const TAIL_LINES = 30
const FIRST_PROMPT_MS = 5000
const FIRST_PROMPT_POLL_MS = 200

async function firstPrompt(call: TerminalCall, terminalId: string): Promise<AgentTerminal | undefined> {
  const until = Date.now() + FIRST_PROMPT_MS
  for (;;) {
    const term = await call.port.get(call.sessionId, terminalId)
    if (!term || term.tracked || term.state === 'exited' || call.signal.aborted || Date.now() >= until) return term
    await settle(FIRST_PROMPT_POLL_MS, call.signal)
  }
}

const runningReason = (term: AgentTerminal): { reason?: string } =>
  term.state === 'running' ? { reason: `${term.command ?? 'A command'} is running in it` } : {}

export const sendKeys = terminalTool({
  name: 'send_keys',
  description: DESCRIPTION.send_keys,
  shape: {
    terminal_id: TERMINAL_ID,
    text: z.string().optional().describe(PARAM.text),
    keys: z.array(z.enum(KEY_NAMES)).optional().describe(PARAM.keys)
  },
  annotations: { title: TITLE.send_keys, openWorldHint: false },
  run: async (call, input) => {
    if (!input.text && !input.keys?.length) throw terminalError.badInput('Give text, keys, or both.')
    call.gate.refuseInPlan(call)
    const term = await liveTerminalOf(call, input.terminal_id)
    const bytes = keyBytes(input.text, input.keys)
    if (term.state === 'idle' && bytes.includes('\r')) throw terminalError.atPrompt(term)
    const shown = keysLabel(input.text, input.keys)
    const ask = { tool: 'send_keys' as const, summary: term.name, detail: shown, ...runningReason(term), input }
    await call.gate.confirm(call, ask)
    const refused = call.port.sendKeys(call.sessionId, term.terminalId, bytes)
    if (refused) throw refusalError(refused, term)
    await settle(SETTLE_MS, call.signal)
    const tail = call.port.read(call.sessionId, term.terminalId, { lines: TAIL_LINES })
    const sent = `Sent ${shown} to "${term.name}".`
    return typeof tail === 'string' ? sent : `${sent}\n\n${screen(tail, TAIL_LINES)}`
  }
})

export const openTerminal = terminalTool({
  name: 'open_terminal',
  description: DESCRIPTION.open_terminal,
  shape: { name: z.string().optional().describe(PARAM.name), show: z.boolean().optional().describe(PARAM.showOpen) },
  annotations: { title: TITLE.open_terminal, openWorldHint: false },
  run: async (call, input) => {
    call.gate.refuseInPlan(call)
    const name = input.name?.trim() || undefined
    const ask = {
      tool: 'open_terminal' as const,
      summary: name ?? 'a new terminal',
      detail: call.deps.rootOf(call.sessionId) ?? '',
      input: name ? { name } : {}
    }
    await call.gate.confirm(call, ask)
    const opened = call.port.open(call.sessionId, name)
    if ('unavailable' in opened) throw terminalError.openFailed(opened.reason)
    if (input.show !== false) call.port.show(call.sessionId, opened.terminalId)
    const term = await firstPrompt(call, opened.terminalId)
    return term ? `Opened ${term.terminalId} "${term.name}" in ${term.cwd}.` : `Opened ${opened.terminalId}.`
  }
})
