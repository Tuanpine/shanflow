// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { z } from 'zod'
import type { AgentTerminal } from '../../ports'
import type { TerminalCall } from './context'
import { PARAM } from './descriptions'
import { terminalError } from './errors'

export const TERMINAL_ID = z.string().describe(PARAM.terminalId)

export async function terminalOf(call: TerminalCall, terminalId: string): Promise<AgentTerminal> {
  const term = await call.port.get(call.sessionId, terminalId)
  if (!term) throw terminalError.notFound(terminalId)
  return term
}

export async function liveTerminalOf(call: TerminalCall, terminalId: string): Promise<AgentTerminal> {
  const term = await terminalOf(call, terminalId)
  if (term.state === 'exited') throw terminalError.exited(term)
  return term
}

export function settle(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted) return resolve()
    const timer = setTimeout(done, ms)
    function done(): void {
      clearTimeout(timer)
      signal.removeEventListener('abort', done)
      resolve()
    }
    signal.addEventListener('abort', done, { once: true })
  })
}
