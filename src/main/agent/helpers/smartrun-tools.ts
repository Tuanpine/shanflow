// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { createSdkMcpServer, tool, type McpSdkServerConfigWithInstance } from '@anthropic-ai/claude-agent-sdk'
import { relative, isAbsolute } from 'path'
import { z } from 'zod'
import type { SmartRunAgentTool } from '@shared/protocol'
import type { SmartRunAgentHooks } from '../../smart-run/advisor'

export const RUN_TOOLS_SERVER = 'smartrun'
const READ_OUTPUT = 'read_run_output'
const PUT_IN_BOX = 'put_in_message_box'
export const RUN_TOOL_NAMES = [READ_OUTPUT, PUT_IN_BOX].map((t) => `mcp__${RUN_TOOLS_SERVER}__${t}`)

const text = (t: string) => ({ content: [{ type: 'text' as const, text: t }] })

export function runToolsServer(hooks: SmartRunAgentHooks): McpSdkServerConfigWithInstance {
  return createSdkMcpServer({
    name: RUN_TOOLS_SERVER,
    version: '1.0.0',
    tools: [
      tool(
        READ_OUTPUT,
        "Read what the run's last run printed: one step's output, or every step's. Use it whenever the user asks about the run's output, an error, failing tests or a step.",
        { step: z.number().int().min(1).optional().describe('The step number, from 1; leave out for every step') },
        async ({ step }) => text(hooks.readOutput(step === undefined ? null : step - 1)),
        { annotations: { readOnlyHint: true }, alwaysLoad: true }
      ),
      tool(
        PUT_IN_BOX,
        "Put text in the user's message box, after anything they've typed. It is never sent: they read it and send it themselves. Use it only when the user asks for it.",
        {
          text: z.string().min(1).describe('The text to put in the box'),
          output: z.boolean().optional().describe("True when it's run output: it goes in as a fenced block")
        },
        async (input) => {
          const lines = hooks.putInMessageBox(input.text, input.output === true)
          return text(`Put ${lines} line${lines === 1 ? '' : 's'} in the message box, after what was typed. Nothing was sent.`)
        },
        { alwaysLoad: true }
      )
    ]
  })
}

const str = (v: unknown): string => (typeof v === 'string' ? v : '')

export function agentToolOf(name: string, input: Record<string, unknown>, projectPath: string): SmartRunAgentTool | null {
  if (name === 'Read') {
    const path = str(input.file_path)
    return path ? { kind: 'read', path: isAbsolute(path) ? relative(projectPath, path) || path : path } : null
  }
  if (name === 'Glob' || name === 'Grep') return { kind: 'search', pattern: str(input.pattern) }
  if (name === `mcp__${RUN_TOOLS_SERVER}__${READ_OUTPUT}`)
    return { kind: 'output', step: typeof input.step === 'number' ? input.step - 1 : null }
  if (name === `mcp__${RUN_TOOLS_SERVER}__${PUT_IN_BOX}`) return { kind: 'message-box', lines: str(input.text).split('\n').length }
  return null
}
