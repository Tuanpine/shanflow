// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { z } from 'zod'
import { terminalTool } from './context'
import { DESCRIPTION, PARAM, TITLE } from './descriptions'
import { refusalError, terminalError } from './errors'
import { runReport } from './format'
import { isOneLine } from './keys'
import { liveTerminalOf, TERMINAL_ID } from './lookup'

const DEFAULT_RUN_S = 30

export const runInTerminal = terminalTool({
  name: 'run_in_terminal',
  description: DESCRIPTION.run_in_terminal,
  shape: {
    terminal_id: TERMINAL_ID,
    command: z.string().describe(PARAM.command),
    timeout_seconds: z.number().int().min(1).max(600).optional().describe(PARAM.runTimeout),
    show: z.boolean().optional().describe(PARAM.showRun)
  },
  annotations: { title: TITLE.run_in_terminal, openWorldHint: false },
  run: async (call, input) => {
    if (!isOneLine(input.command)) throw terminalError.notOneLine()
    call.gate.refuseInPlan(call)
    const verdict = await call.gate.verdict(call.sessionId, input.command)
    if (verdict?.verdict === 'deny') throw terminalError.deniedByRule(verdict.rule)
    const term = await liveTerminalOf(call, input.terminal_id)
    if (term.state === 'running') throw terminalError.busy(term)
    const ask = {
      tool: 'run_in_terminal' as const,
      summary: term.name,
      detail: input.command,
      input: { terminal_id: term.terminalId, command: input.command }
    }
    await call.gate.confirm(call, ask, verdict?.verdict)
    const seconds = input.timeout_seconds ?? DEFAULT_RUN_S
    if (input.show) call.port.show(call.sessionId, term.terminalId)
    const ran = await call.port.run(call.sessionId, term.terminalId, input.command, {
      timeoutMs: seconds * 1000,
      signal: call.signal
    })
    if (typeof ran === 'string') throw refusalError(ran, term)
    return runReport(ran, seconds)
  }
})
