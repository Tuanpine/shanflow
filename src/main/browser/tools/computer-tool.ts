// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { z } from 'zod'
import type { ComputerAction, Point, PointTarget } from '../../ports'
import { browserError } from '../errors'
import { browserTool, type ToolInput } from './context'
import { DESCRIPTION, PARAM, TITLE } from './descriptions'
import { TAB_ID } from './page-tools'
import { isLookAction } from './plan-safe'

const ACTIONS = [
  'left_click',
  'right_click',
  'double_click',
  'triple_click',
  'hover',
  'left_click_drag',
  'type',
  'key',
  'scroll',
  'scroll_to',
  'wait',
  'screenshot',
  'zoom'
] as const

const DEFAULT_SCROLL = 3

const shape = {
  action: z.enum(ACTIONS).describe(PARAM.action),
  tabId: TAB_ID,
  coordinate: z.array(z.number()).length(2).optional().describe(PARAM.coordinate),
  ref: z.string().optional().describe(PARAM.ref),
  text: z.string().optional().describe(PARAM.text),
  modifiers: z.string().optional().describe(PARAM.modifiers),
  scroll_direction: z.enum(['up', 'down', 'left', 'right']).optional().describe(PARAM.scrollDirection),
  scroll_amount: z.number().int().min(1).max(20).optional().describe(PARAM.scrollAmount),
  start_coordinate: z.array(z.number()).length(2).optional().describe(PARAM.startCoordinate),
  region: z.array(z.number()).length(4).optional().describe(PARAM.region),
  duration: z.number().min(0).max(10).optional().describe(PARAM.duration),
  repeat: z.number().int().min(1).max(50).optional().describe(PARAM.repeat)
}

type ComputerInput = ToolInput<typeof shape>
type Pointer = Extract<ComputerAction, { target: PointTarget }>['action']

function need<T>(value: T | undefined, missing: string): T {
  if (value === undefined) throw browserError.badInput(missing)
  return value
}

function point([x = 0, y = 0]: number[]): Point {
  return [x, y]
}

function targetOf(action: Pointer, input: ComputerInput): PointTarget {
  if (input.ref !== undefined && input.coordinate !== undefined) {
    throw browserError.badInput(`${action} takes a ref or a coordinate, not both.`)
  }
  if (input.ref !== undefined) return { ref: input.ref }
  return { coordinate: point(need(input.coordinate, `${action} needs a ref or a coordinate.`)) }
}

const pointer =
  (action: Pointer) =>
  (input: ComputerInput): ComputerAction => ({
    action,
    target: targetOf(action, input),
    modifiers: (input.modifiers ?? '').split('+').map((m) => m.trim()).filter(Boolean)
  })

const BUILD: { [K in ComputerAction['action']]: (input: ComputerInput) => ComputerAction } = {
  left_click: pointer('left_click'),
  right_click: pointer('right_click'),
  double_click: pointer('double_click'),
  triple_click: pointer('triple_click'),
  hover: pointer('hover'),
  left_click_drag: (i) => {
    const missing = 'left_click_drag needs start_coordinate and coordinate.'
    return { action: 'left_click_drag', from: point(need(i.start_coordinate, missing)), to: point(need(i.coordinate, missing)) }
  },
  type: (i) => ({ action: 'type', text: need(i.text, 'type needs text.') }),
  key: (i) => ({ action: 'key', keys: need(i.text, 'key needs text: the keys to press.'), repeat: i.repeat ?? 1 }),
  scroll: (i) => ({
    action: 'scroll',
    at: i.coordinate && point(i.coordinate),
    direction: need(i.scroll_direction, 'scroll needs a scroll_direction.'),
    amount: i.scroll_amount ?? DEFAULT_SCROLL
  }),
  scroll_to: (i) => ({ action: 'scroll_to', ref: need(i.ref, 'scroll_to needs a ref.') }),
  wait: (i) => ({ action: 'wait', seconds: need(i.duration, 'wait needs a duration.') }),
  screenshot: () => ({ action: 'screenshot' }),
  zoom: (i) => {
    const [x0 = 0, y0 = 0, x1 = 0, y1 = 0] = need(i.region, 'zoom needs a region.')
    return { action: 'zoom', region: [x0, y0, x1, y1] }
  }
}

export function toAction(input: ComputerInput): ComputerAction {
  return BUILD[input.action](input)
}

export const computer = browserTool({
  name: 'computer',
  description: DESCRIPTION.computer,
  shape,
  annotations: { title: TITLE.computer, openWorldHint: false },
  planSafe: (input) => isLookAction(input.action),
  run: (ctx, input, agent) => agent.act(ctx, input.tabId, toAction(input))
})
