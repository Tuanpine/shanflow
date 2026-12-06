// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { z } from 'zod'
import type { AgentEngine } from '@shared/protocol'
import { enginesWith } from '@shared/engines'
import type { AppToolDef, AppToolServer } from '../../ports'
import { MESSAGE_BUS_SERVER } from '../../app-mcp-names'
import type { CrossAgents } from './cross-agents'

export const CROSS_AGENT_TOOL = 'run_cross_engine_agent'

const SHAPE = {
  engine: z.enum(enginesWith((c) => c.subAgents) as [AgentEngine, ...AgentEngine[]]).describe("Another engine than this session's."),
  description: z.string().describe('A short name for the task (3-6 words), shown in the Background tasks list.'),
  prompt: z
    .string()
    .describe(
      "The whole task: it starts with none of this conversation. Name the files or area and what to report back, with the file paths and lines you'll need to check it. It reads and searches this folder but can't change files or ask anyone anything."
    ),
  user_request: z
    .string()
    .describe(
      "The user's words asking for this, copied exactly from their messages this turn or from their rules or memory (CLAUDE.md, AGENTS.md, memory files), with no quote marks added: the sentence that asks, naming the engine or one of its models. Without them nothing starts."
    ),
  model: z.string().optional().describe("A model id for that engine, only when the user named one. Leave it out for that engine's default."),
  effort: z.enum(['low', 'medium', 'high', 'extra']).optional().describe('Reasoning effort, only when the user named one.')
}

export const CROSS_AGENT_TOOLS: readonly AppToolDef[] = [
  {
    name: CROSS_AGENT_TOOL,
    description:
      'Run a sub-agent on another engine, only when the user asked for that engine. It starts fresh with your prompt, works read-only in this folder, and shows in the user\'s Background tasks list. Its result comes back either in this call\'s reply or as a task notification when it ends, so don\'t poll for it. This call\'s reply says whether it started, and if not, why.',
    shape: SHAPE,
    annotations: { title: 'Run sub-agent on another engine', openWorldHint: false }
  }
]

export function crossAgentToolServer(agents: Pick<CrossAgents, 'start'>): AppToolServer {
  return {
    name: MESSAGE_BUS_SERVER,
    tools: CROSS_AGENT_TOOLS,
    call: async (origin, tool, args, signal) => {
      const a = z.object(SHAPE).safeParse(args)
      if (tool !== CROSS_AGENT_TOOL || !a.success) return `Error: invalid arguments for ${tool}.`
      const { engine, description, prompt, user_request: userRequest, model, effort } = a.data
      return agents.start(origin, { engine, description, prompt, userRequest, model, effort }, signal)
    }
  }
}
