// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
// Tool description text withheld from the public source.
import { z } from 'zod'
import { parseNextStep } from '@shared/next-step'
import type { AppToolDef, AppToolServer } from '../../ports'
import { MESSAGE_BUS_SERVER } from '../../app-mcp-names'

const MAX_ASK = 100
const MAX_RECAP = 300
const MAX_LABEL = 24
const MAX_LABEL_WORDS = 4
const MAX_BUTTONS = 2

const BUTTON = z.object({
  label: z
    .string()
    .optional()
    .describe(''),
  action: z
    .enum(['create_pr'])
    .optional()
    .describe('')
})

const WRAP_UP_SHAPE = {
  ask: z
    .string()
    .optional()
    .describe(''),
  actions: z
    .array(BUTTON)
    .optional()
    .describe(''),
  recap: z
    .string()
    .describe('')
}

export const WRAP_UP_TOOLS: readonly AppToolDef[] = [
  {
    name: 'wrap_up',
    description: '',
    shape: WRAP_UP_SHAPE,
    annotations: { title: 'Wrap up', readOnlyHint: true, openWorldHint: false },
    alwaysLoad: true
  }
]

const NO_RECAP = 'Error: wrap_up needs a recap: what is now true and where it stands. Nothing was shown.'
const SHOWN = 'Shown in the next-step form.'
const NOTHING_PENDING = 'Nothing is pending, so the app draws no form.'
const NO_BUTTONS =
  'The form drew no buttons: it needs ask and at least one entry in actions ({"label": "Yes, do it"}); when nothing is left for the user, the recap alone is the whole call.'
const CLOSE =
  'Your closing message is your answer to the user: write it now, in full, as the last thing you say this turn.'
const CLOSE_SHOWN = `${CLOSE} The form asks your question, so do not ask it again.`
const CLOSE_NOT_SHOWN = `${CLOSE} If you have a question for the user, put it there.`

const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : '')

function labelsOf(actions: unknown[]): string[] {
  return actions.flatMap((a) => {
    const label = typeof a === 'object' && a !== null && !('action' in a) ? str((a as { label?: unknown }).label) : ''
    return label ? [label] : []
  })
}

function advice(args: Record<string, unknown>): string[] {
  const actions = Array.isArray(args.actions) ? args.actions : []
  const labels = labelsOf(actions)
  return [
    ...(str(args.ask).length > MAX_ASK ? [`The ask is over ${MAX_ASK} characters: one short sentence.`] : []),
    ...(actions.length > MAX_BUTTONS ? [`Only the first ${MAX_BUTTONS} buttons are drawn.`] : []),
    ...(labels.some((l) => l.length > MAX_LABEL || l.split(/\s+/).length > MAX_LABEL_WORDS)
      ? [`A button label is too long: 1–3 words, at most ${MAX_LABEL} characters.`]
      : []),
    ...(labels.some((l) => /^[/!]/.test(l)) ? ['A label starting with / or ! is not drawn.'] : []),
    ...(str(args.recap).length > MAX_RECAP
      ? [`The recap is over ${MAX_RECAP} characters: two or three short sentences.`]
      : [])
  ]
}

export function wrapUpReply(args: Record<string, unknown>): string {
  const step = parseNextStep(args)
  if (!step) return NO_RECAP
  const shown = step.ask !== undefined
  const head = !shown ? NOTHING_PENDING : step.buttons.length ? SHOWN : `${SHOWN} ${NO_BUTTONS}`
  return [head, ...advice(args), shown ? CLOSE_SHOWN : CLOSE_NOT_SHOWN].join('\n')
}

export function nextStepToolServer(): AppToolServer {
  return {
    name: MESSAGE_BUS_SERVER,
    tools: WRAP_UP_TOOLS,
    call: async (_origin, tool, args) =>
      tool === 'wrap_up' ? wrapUpReply(args) : `Error: unknown tool "${tool}" on ${MESSAGE_BUS_SERVER}.`
  }
}
