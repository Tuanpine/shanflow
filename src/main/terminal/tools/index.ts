// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { z } from 'zod'
import type { AppToolDef, AppToolRefusals, AppToolServer, TerminalsPort } from '../../ports'
import { TERMINAL_SERVER } from '../../app-mcp-names'
import type { TerminalCall, TerminalToolDeps, TerminalToolSpec } from './context'
import { TerminalToolError, terminalError } from './errors'
import { TerminalGate } from './gate'
import { openTerminal, sendKeys } from './input-tools'
import { listTerminals, readTerminal } from './read-tools'
import { runInTerminal } from './run-tool'

export type { TerminalAnswer, TerminalAsk, TerminalToolDeps } from './context'

export const TERMINAL_TOOLS: readonly TerminalToolSpec[] = [listTerminals, readTerminal, runInTerminal, sendKeys, openTerminal]

const BY_NAME = new Map<string, TerminalToolSpec>(TERMINAL_TOOLS.map((spec) => [spec.name, spec]))

const TOOL_DEFS: readonly AppToolDef[] = TERMINAL_TOOLS.map((spec) => ({
  name: spec.name,
  description: spec.description,
  shape: spec.shape,
  annotations: spec.annotations
}))

const REFUSALS: AppToolRefusals = {
  child: 'Only the main conversation can use terminals. Return what you want done in one.',
  detached: 'Terminals are not available right now.'
}

interface ToolCall {
  origin: string
  tool: string
  args: Record<string, unknown>
  signal: AbortSignal
}

export function terminalToolServer(port: TerminalsPort, deps: TerminalToolDeps): AppToolServer {
  const gate = new TerminalGate(deps)
  return {
    name: TERMINAL_SERVER,
    tools: TOOL_DEFS,
    refusals: REFUSALS,
    call: async (origin, tool, args, signal) => {
      const call = { origin, tool, args, signal }
      try {
        return { text: await runTool(call, { port, deps, gate }) }
      } catch (e) {
        const failure = asToolError(e, signal)
        return { text: failure.message, error: failure.errorClass }
      }
    }
  }
}

async function runTool(call: ToolCall, ctx: Pick<TerminalCall, 'port' | 'deps' | 'gate'>): Promise<string> {
  const spec = BY_NAME.get(call.tool)
  if (!spec) throw terminalError.badInput(`There is no terminal tool named ${call.tool}.`)
  const parsed = z.object(spec.shape).safeParse(call.args)
  if (!parsed.success) throw terminalError.badInput(z.prettifyError(parsed.error))
  const mode = ctx.deps.modeOf(call.origin)
  return await spec.run({ ...ctx, sessionId: call.origin, signal: call.signal, mode }, parsed.data)
}

function asToolError(e: unknown, signal: AbortSignal): TerminalToolError {
  if (signal.aborted) return terminalError.stopped()
  if (e instanceof TerminalToolError) return e
  throw e
}
