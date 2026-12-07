// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { z } from 'zod'
import type { AppToolDef, AppToolRefusals, AppToolReply, AppToolServer } from '../../ports'
import { COMPUTER_SERVER } from '../../app-mcp-names'
import { logger } from '../../platform/logger'
import type { ComputerUse } from '../computer-use'
import { CHILD_REFUSAL, ComputerToolError, computerError } from '../errors'
import { listApps, openApp, requestAccess, screenshot } from './app-tools'
import type { ComputerToolSpec } from './context'
import { click, drag, key, move, scroll, type } from './input-tools'

const log = logger('computer/tools')

export const COMPUTER_TOOLS: readonly ComputerToolSpec[] = [
  requestAccess,
  listApps,
  openApp,
  screenshot,
  click,
  move,
  drag,
  scroll,
  type,
  key
]

const BY_NAME = new Map<string, ComputerToolSpec>(COMPUTER_TOOLS.map((spec) => [spec.name, spec]))

const TOOL_DEFS: readonly AppToolDef[] = COMPUTER_TOOLS.map((spec) => ({
  name: spec.name,
  description: spec.description,
  shape: spec.shape,
  annotations: spec.annotations
}))

const REFUSALS: AppToolRefusals = {
  child: CHILD_REFUSAL,
  detached: 'Computer use is not available right now.'
}

interface ToolCall {
  origin: string
  tool: string
  args: Record<string, unknown>
  signal: AbortSignal
}

export function computerToolServer(use: ComputerUse): AppToolServer {
  return {
    name: COMPUTER_SERVER,
    tools: TOOL_DEFS,
    refusals: REFUSALS,
    call: (origin, tool, args, signal) => callTool(use, { origin, tool, args, signal })
  }
}

async function callTool(use: ComputerUse, call: ToolCall): Promise<AppToolReply> {
  try {
    const out = await runTool(use, call)
    return { text: out.text, ...(out.image ? { images: [out.image] } : {}) }
  } catch (e) {
    const failure = asToolError(e, call)
    return { text: failure.message, error: failure.errorClass }
  }
}

async function runTool(use: ComputerUse, call: ToolCall): ReturnType<ComputerToolSpec['run']> {
  const spec = BY_NAME.get(call.tool)
  if (!spec) throw computerError.badInput(`There is no computer tool named ${call.tool}.`)
  const parsed = z.object(spec.shape).safeParse(call.args)
  if (!parsed.success) throw computerError.badInput(z.prettifyError(parsed.error))
  await use.admit(call.origin, call.tool, call.signal, spec.screen)
  const run = () => spec.run({ sessionId: call.origin, signal: call.signal, use }, parsed.data)
  if (!spec.screen) return await run()
  const cancel = (): void => use.desktop.close()
  call.signal.addEventListener('abort', cancel, { once: true })
  try {
    return await run()
  } finally {
    call.signal.removeEventListener('abort', cancel)
  }
}

function asToolError(e: unknown, call: ToolCall): ComputerToolError {
  if (call.signal.aborted) return computerError.stopped()
  if (e instanceof ComputerToolError) return e
  const message = e instanceof Error ? e.message : String(e)
  log.warn(`[${call.origin.slice(0, 8)}] ${call.tool} failed: ${message}`)
  return computerError.failed(message)
}
