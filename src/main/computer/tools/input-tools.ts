// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { z } from 'zod'
import { screenReply } from './app-tools'
import { computerTool } from './context'
import { DESCRIPTION, PARAM, TITLE } from './descriptions'

const coord = (describe: string) => z.number().int().min(0).describe(describe)
const point = { x: coord(PARAM.x), y: coord(PARAM.y) }
const ACTS = { openWorldHint: false } as const
const TYPE_MAX_CHARS = 2000

const CLICK_WORD = { 1: 'Clicked', 2: 'Double-clicked', 3: 'Triple-clicked' } as const

export const click = computerTool({
  name: 'click',
  description: DESCRIPTION.click,
  shape: {
    ...point,
    button: z.enum(['left', 'right', 'middle']).optional().describe(PARAM.button),
    count: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional().describe(PARAM.count)
  },
  annotations: { title: TITLE.click, ...ACTS },
  screen: true,
  run: async ({ use, sessionId }, { x, y, button = 'left', count = 1 }) => {
    const app = await use.appAt(sessionId, { x, y })
    await use.desktop.click({ x, y }, button, count)
    const how = button === 'left' ? CLICK_WORD[count] : `${CLICK_WORD[count]} (${button})`
    return screenReply(use, `${how} at (${x}, ${y}) in ${app.name}.`, true)
  }
})

export const move = computerTool({
  name: 'move',
  description: DESCRIPTION.move,
  shape: point,
  annotations: { title: TITLE.move, ...ACTS },
  screen: true,
  run: async ({ use, sessionId }, { x, y }) => {
    const app = await use.appAt(sessionId, { x, y })
    await use.desktop.move({ x, y })
    return screenReply(use, `Moved to (${x}, ${y}) over ${app.name}.`, true)
  }
})

export const drag = computerTool({
  name: 'drag',
  description: DESCRIPTION.drag,
  shape: { from_x: coord(PARAM.x), from_y: coord(PARAM.y), to_x: coord(PARAM.x), to_y: coord(PARAM.y) },
  annotations: { title: TITLE.drag, ...ACTS },
  screen: true,
  run: async ({ use, sessionId }, { from_x, from_y, to_x, to_y }) => {
    const from = { x: from_x, y: from_y }
    const to = { x: to_x, y: to_y }
    await use.appAt(sessionId, from)
    await use.appAt(sessionId, to)
    await use.desktop.drag(from, to)
    return screenReply(use, `Dragged from (${from_x}, ${from_y}) to (${to_x}, ${to_y}).`, true)
  }
})

export const scroll = computerTool({
  name: 'scroll',
  description: DESCRIPTION.scroll,
  shape: { ...point, dx: z.number().int().optional().describe(PARAM.dx), dy: z.number().int().optional().describe(PARAM.dy) },
  annotations: { title: TITLE.scroll, ...ACTS },
  screen: true,
  run: async ({ use, sessionId }, { x, y, dx = 0, dy = 0 }) => {
    const app = await use.appAt(sessionId, { x, y })
    await use.desktop.scroll({ x, y }, dx, dy)
    return screenReply(use, `Scrolled at (${x}, ${y}) in ${app.name}.`, true)
  }
})

export const type = computerTool({
  name: 'type',
  description: DESCRIPTION.type,
  shape: { text: z.string().min(1).max(TYPE_MAX_CHARS).describe(PARAM.text) },
  annotations: { title: TITLE.type, ...ACTS },
  screen: true,
  run: async ({ use, sessionId }, { text }) => {
    const app = await use.front(sessionId)
    await use.desktop.type(text)
    return screenReply(use, `Typed into ${app.name}.`, true)
  }
})

export const key = computerTool({
  name: 'key',
  description: DESCRIPTION.key,
  shape: { combo: z.string().min(1).describe(PARAM.combo) },
  annotations: { title: TITLE.key, ...ACTS },
  screen: true,
  run: async ({ use, sessionId }, { combo }) => {
    const app = await use.front(sessionId)
    await use.pressKey(combo)
    return screenReply(use, `Pressed ${combo} in ${app.name}.`, true)
  }
})
