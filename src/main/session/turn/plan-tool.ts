// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { z } from 'zod'
import type { PlanStep } from '@shared/protocol'
import type { AppToolDef, AppToolServer } from '../../ports'
import { MESSAGE_BUS_SERVER } from '../../app-mcp-names'
import { applyPlanUpdate, shownPlans } from '../../transcript'

const ITEM = z.object({
  content: z.string(),
  status: z.enum(['pending', 'in_progress', 'completed']),
  session: z
    .string()
    .optional()
    .describe(
      "When you delegated this step to a session you started: that session's short name (from start_session's result). The app shows its live state on the step."
    )
})

const UPDATE_PLAN_SHAPE = {
  items: z.array(ITEM).optional().describe('The whole plan, in order (1–12 steps); replaces the previous list.'),
  scope: z.string().optional().describe('Optional; what this request is to the session.'),
  advance: z.boolean().optional().describe('Completes the in_progress step and starts the next pending one.'),
  done: z.array(z.number().int()).optional().describe('Steps to mark completed, counted from 1.'),
  start: z.number().int().optional().describe('The step to start, counted from 1.')
}

export const UPDATE_PLAN_TOOLS: readonly AppToolDef[] = [
  {
    name: 'update_plan',
    description:
      'Keep the task list the app shows under the status line while you work: {"items": [...]} with the whole plan on the first call of the turn and whenever it changes, {"advance": true} alongside the call that begins the next step, {"done": [n], "start": m} out of order (1-based). Always send it in the same message as another tool call, never alone. Keep exactly one step in_progress; leave the last one in_progress: the app checks it off when your turn ends normally.',
    shape: UPDATE_PLAN_SHAPE,
    annotations: { title: 'Update plan', readOnlyHint: true, openWorldHint: false },
    alwaysLoad: true
  }
]

export function planToolServer(plans: ReadonlyMap<string, PlanStep[]> = shownPlans): AppToolServer {
  return {
    name: MESSAGE_BUS_SERVER,
    tools: UPDATE_PLAN_TOOLS,
    call: async (origin, tool, args) =>
      tool === 'update_plan'
        ? applyPlanUpdate(plans.get(origin), args).reply
        : `Error: unknown tool "${tool}" on ${MESSAGE_BUS_SERVER}.`
  }
}
