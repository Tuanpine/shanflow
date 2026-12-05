// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ActResult, ComputerAction, Point, PointTarget } from '../../ports'
import { sleep } from '../abort'
import { describeRef } from '../cdp/ax-format'
import { currentViewport, screenshot, zoom } from '../cdp/capture'
import { centreOf, frameHolds, regionToCss, toCss, type Frame } from '../cdp/frames'
import { refPoint, scrollIntoView, type MouseButton } from '../cdp/input-driver'
import { clipboardKey, modifierMask, parseKeys } from '../cdp/key-names'
import { browserError } from '../errors'
import { outsideHost } from '../local-page'
import type { PageOp } from './page-op'

type Action<K extends ComputerAction['action']> = Extract<ComputerAction, { action: K }>
type Actor<K extends ComputerAction['action']> = (op: PageOp, a: Action<K>) => Promise<ActResult>
type Click = Action<'left_click' | 'right_click' | 'double_click' | 'triple_click' | 'hover'>

const MAX_WAIT_S = 10
const CLIPBOARD_OFF = 'Clipboard keys are off on websites; type the text with the type action.'

const ACTORS: { [K in ComputerAction['action']]: Actor<K> } = {
  left_click: (op, a) => click(op, a, { button: 'left', count: 1, verb: 'Clicked' }),
  right_click: (op, a) => click(op, a, { button: 'right', count: 1, verb: 'Right-clicked' }),
  double_click: (op, a) => click(op, a, { button: 'left', count: 2, verb: 'Double-clicked' }),
  triple_click: (op, a) => click(op, a, { button: 'left', count: 3, verb: 'Triple-clicked' }),
  hover,
  left_click_drag: drag,
  type: typeText,
  key: pressKeys,
  scroll,
  scroll_to: scrollTo,
  wait,
  screenshot: takeScreenshot,
  zoom: zoomIn
}

export function act(op: PageOp, action: ComputerAction): Promise<ActResult> {
  const actor = ACTORS[action.action] as (op: PageOp, a: ComputerAction) => Promise<ActResult>
  return actor(op, action)
}

async function click(op: PageOp, a: Click, how: { button: MouseButton; count: number; verb: string }): Promise<ActResult> {
  const modifiers = modifierMask(a.modifiers, op.platform)
  if (typeof modifiers === 'string') throw browserError.badInput(modifiers)
  const { point, label } = await pointOf(op, a.target)
  await op.input.click(point, { button: how.button, count: how.count, modifiers })
  return { text: `${how.verb} ${label}.` }
}

async function hover(op: PageOp, a: Click): Promise<ActResult> {
  const { point, label } = await pointOf(op, a.target)
  await op.input.hover(point)
  return { text: `Hovered over ${label}.` }
}

async function drag(op: PageOp, a: Action<'left_click_drag'>): Promise<ActResult> {
  const from = await onScreenshot(op, a.from)
  const to = await onScreenshot(op, a.to)
  await op.input.drag(from, to)
  return { text: `Dragged from ${at(a.from)} to ${at(a.to)}.` }
}

async function typeText(op: PageOp, a: Action<'type'>): Promise<ActResult> {
  await op.input.type(a.text, op.visible())
  const n = [...a.text].length
  return { text: `Typed ${n} character${n === 1 ? '' : 's'}.` }
}

async function pressKeys(op: PageOp, a: Action<'key'>): Promise<ActResult> {
  const strokes = parseKeys(a.keys, op.platform)
  if (typeof strokes === 'string') throw browserError.badInput(strokes)
  const onSite = [op.page.url, op.handle.focusedOrigin()].some((url) => url !== undefined && outsideHost(url) !== null)
  if (onSite && strokes.some(clipboardKey)) throw browserError.badInput(CLIPBOARD_OFF)
  await op.input.keys(strokes, a.repeat)
  return { text: `Pressed ${a.keys.trim()}${a.repeat > 1 ? ` ${a.repeat} times` : ''}.` }
}

async function scroll(op: PageOp, a: Action<'scroll'>): Promise<ActResult> {
  const point = a.at ? await onScreenshot(op, a.at) : centreOf(await currentViewport(op.cdp, op.memo.navSeq))
  await op.input.scroll(point, a.direction, a.amount)
  return { text: `Scrolled ${a.direction} ${a.amount}.` }
}

async function scrollTo(op: PageOp, a: Action<'scroll_to'>): Promise<ActResult> {
  const target = op.memo.refs.target(a.ref)
  if (!target || !(await scrollIntoView(op.cdp, target.backendNodeId))) throw browserError.refNotFound(a.ref)
  return { text: `Scrolled ${describeRef(a.ref.trim(), target)} into view.` }
}

async function wait(op: PageOp, a: Action<'wait'>): Promise<ActResult> {
  const seconds = Math.min(MAX_WAIT_S, Math.max(0, a.seconds))
  await sleep(seconds * 1000, op.signal)
  return { text: `Waited ${seconds} second${seconds === 1 ? '' : 's'}.` }
}

async function takeScreenshot(op: PageOp): Promise<ActResult> {
  const { shot, frame } = await screenshot(op.handle, op.cdp, op.memo.navSeq, op.signal)
  op.memo.frame = frame
  return {
    text: `Screenshot of ${op.page.id}, ${shot.width}×${shot.height}. Coordinates for computer refer to this image.`,
    image: shot.image
  }
}

async function zoomIn(op: PageOp, a: Action<'zoom'>): Promise<ActResult> {
  const frame = await lastFrame(op)
  const rect = regionToCss(frame, a.region)
  if (rect.width < 1 || rect.height < 1) throw browserError.badInput('zoom needs a region with some width and height.')
  const shot = await zoom(op.handle, frame, a.region, op.signal)
  const what = `Zoomed into [${a.region.join(', ')}] of the screenshot, ${shot.width}×${shot.height}.`
  return { text: `${what} Coordinates for computer still refer to the screenshot.`, image: shot.image }
}

async function pointOf(op: PageOp, target: PointTarget): Promise<{ point: Point; label: string }> {
  if ('coordinate' in target) return { point: await onScreenshot(op, target.coordinate), label: at(target.coordinate) }
  const found = op.memo.refs.target(target.ref)
  const point = found && (await refPoint(op.cdp, found.backendNodeId))
  if (!found || !point) throw browserError.refNotFound(target.ref)
  return { point, label: describeRef(target.ref.trim(), found) }
}

async function onScreenshot(op: PageOp, point: Point): Promise<Point> {
  return toCss(await lastFrame(op), point)
}

async function lastFrame(op: PageOp): Promise<Frame> {
  const now = await currentViewport(op.cdp, op.memo.navSeq)
  const frame = op.memo.frame
  if (!frameHolds(frame, now)) throw browserError.needsScreenshot()
  return frame
}

function at([x, y]: Point): string {
  return `(${Math.round(x)}, ${Math.round(y)})`
}
