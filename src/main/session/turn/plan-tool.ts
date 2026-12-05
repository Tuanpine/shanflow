// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { z } from 'zod'
import type { PlanStep } from '@shared/protocol'
import type { AppToolDef, AppToolServer } from '../../ports'
import { MESSAGE_BUS_SERVER } from '../../app-mcp-names'
import { applyPlanUpdate, shownPlans } from '../../transcript'

const ITEM = z.object({
  content: z.string().describe('The step: a short imperative, about 7 words.'),
  status: z
    .enum(['pending', 'in_progress', 'completed'])
    .describe('"in_progress" for the one step you are on, "completed" for finished steps, "pending" for the rest.'),
  session: z
    .string()
    .optional()
    .describe(
      'For a step handed to a session you started: its title as start_session\'s result quotes it (Started "<title>"), not its session id. The step then shows that session\'s live state.'
    )
})

const UPDATE_PLAN_SHAPE = {
  items: z
    .array(ITEM)
    .optional()
    .describe("The whole plan in order, 1–12 steps. Replaces the list and every step's status."),
  scope: z.string().optional(),
  advance: z
    .boolean()
    .optional()
    .describe(
      'Completes the step in progress and starts the next pending one. Send it with the first tool call of each new step.'
    ),
  done: z.array(z.number().int()).optional().describe('Step numbers to complete, counted from 1.'),
  start: z
    .number()
    .int()
    .optional()
    .describe(
      "The step number to start, counted from 1. It doesn't complete the step in progress: put that one in done."
    )
}

export const UPDATE_PLAN_TOOLS: readonly AppToolDef[] = [
  {
    name: 'update_plan',
    description:
      "Updates the live task list the user follows. Use it in every turn that edits a file, or runs two or more commands, searches or file reads in all, whoever started it; only a turn with no edits and at most one command, search or read skips it. Whole plan: {\"items\": [...]} with the turn's first tool call and whenever the plan changes. Every time you start the next step: {\"advance\": true} in the same message as that step's first tool call (it completes the step in progress and starts the next one); skipping it leaves the list stuck on an old step. Several steps finished, or out of order: {\"done\": [n, …], \"start\": m}, counted from 1. Always send it alongside another tool call, never alone. Keep exactly one step \"in_progress\". Last update, with wrap_up or your last tool call: every finished step done and only the step you are finishing \"in_progress\"; the app checks that one off when the turn ends normally, and steps left \"pending\" show as not done.",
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
