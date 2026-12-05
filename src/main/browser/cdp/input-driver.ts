// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { Point } from '../../ports'
import { sleep } from '../abort'
import type { GuestHandle } from '../guest-driver'
import { keyInputs, type KeyStroke } from './key-names'
import { unlessRefused, type Cdp } from './lease'

export type MouseButton = 'left' | 'right'
export type ScrollDirection = 'up' | 'down' | 'left' | 'right'

export interface InputTarget {
  cdp: Cdp
  handle: Pick<GuestHandle, 'synthetic' | 'insertText' | 'sendKey' | 'pasteText'>
  signal: AbortSignal
  cursor(point: Point, press: boolean): Promise<void>
  world(): Promise<number>
}

const TYPE_PACE_MS = 15
const PACED_CHARS = 100
const DRAG_STEPS = 8
const WHEEL_STEP = 100
const BUTTON_BITS: Record<MouseButton, number> = { left: 1, right: 2 }

const LISTEN = `(() => {
  let doc = document
  for (let el = doc.activeElement; el && el.tagName === 'IFRAME'; el = doc.activeElement) {
    if (!el.contentDocument) return false
    doc = el.contentDocument
  }
  const chord = { doc, event: undefined }
  doc.defaultView.addEventListener('keydown', (e) => { chord.event = e }, { capture: true, once: true })
  globalThis.__chord = chord
  return true
})()`
const RUN = `((command) => {
  const chord = globalThis.__chord
  globalThis.__chord = undefined
  if (!chord || !chord.event || chord.event.defaultPrevented) return false
  return command === 'paste' || chord.doc.execCommand(command)
})`

export class InputDriver {
  public constructor(private readonly t: InputTarget) {}

  public async click(point: Point, how: { button: MouseButton; count: number; modifiers: number }): Promise<void> {
    const { button, count, modifiers } = how
    await this.t.cursor(point, true)
    await this.ourMouse(async () => {
      await this.mouse('mouseMoved', point, { modifiers })
      for (let n = 1; n <= count; n++) {
        await this.mouse('mousePressed', point, { button, buttons: BUTTON_BITS[button], clickCount: n, modifiers })
        await this.mouse('mouseReleased', point, { button, clickCount: n, modifiers })
      }
    })
  }

  public async hover(point: Point): Promise<void> {
    await this.t.cursor(point, false)
    await this.ourMouse(() => this.mouse('mouseMoved', point, {}))
  }

  public async drag(from: Point, to: Point): Promise<void> {
    await this.t.cursor(from, true)
    await this.ourMouse(async () => {
      await this.mouse('mouseMoved', from, {})
      await this.mouse('mousePressed', from, { button: 'left', buttons: 1, clickCount: 1 })
    })
    await this.t.cursor(to, true)
    await this.ourMouse(async () => {
      for (let i = 1; i <= DRAG_STEPS; i++) {
        const step: Point = [from[0] + ((to[0] - from[0]) * i) / DRAG_STEPS, from[1] + ((to[1] - from[1]) * i) / DRAG_STEPS]
        await this.mouse('mouseMoved', step, { button: 'left', buttons: 1 })
      }
      await this.mouse('mouseReleased', to, { button: 'left', clickCount: 1 })
    })
  }

  public async type(text: string, paced: boolean): Promise<void> {
    const chars = [...text]
    const each = paced ? chars.slice(0, PACED_CHARS) : []
    const rest = chars.slice(each.length).join('')
    for (const [i, ch] of each.entries()) {
      if (i > 0) await sleep(TYPE_PACE_MS, this.t.signal)
      await this.t.handle.insertText(ch)
    }
    if (rest) await this.t.handle.insertText(rest)
    await this.landed()
  }

  public async keys(strokes: KeyStroke[], repeat: number): Promise<void> {
    await this.t.handle.synthetic('keys', async () => {
      for (let r = 0; r < repeat; r++) {
        for (const stroke of strokes) {
          const { command } = stroke
          const listening = command !== undefined && (await this.inWorld(LISTEN))
          for (const event of keyInputs(stroke)) this.t.handle.sendKey(event)
          if (listening) await this.command(command)
        }
      }
      await this.landed()
    })
  }

  public async scroll(point: Point, direction: ScrollDirection, amount: number): Promise<void> {
    const delta = amount * WHEEL_STEP
    const deltaX = direction === 'left' ? -delta : direction === 'right' ? delta : 0
    const deltaY = direction === 'up' ? -delta : direction === 'down' ? delta : 0
    await this.t.cursor(point, false)
    await this.ourMouse(() => this.mouse('mouseWheel', point, { deltaX, deltaY }))
  }

  private async command(command: string): Promise<void> {
    if (!(await this.inWorld(`${RUN}(${JSON.stringify(command)})`)) || command !== 'paste') return
    await this.t.handle.pasteText()
    await this.landed()
  }

  private async inWorld(expression: string): Promise<boolean> {
    const contextId = await this.t.world()
    const out = await this.t.cdp.send<{ result: { value?: unknown } }>('Runtime.evaluate', { expression, contextId, userGesture: true, returnByValue: true })
    return out.result.value === true
  }

  private async landed(): Promise<void> {
    await this.t.cdp.send('Runtime.evaluate', { expression: '0' })
  }

  private async mouse(type: string, [x, y]: Point, extra: Record<string, unknown>): Promise<void> {
    await this.t.cdp.send('Input.dispatchMouseEvent', { type, x, y, ...extra })
  }

  private ourMouse<T>(fn: () => Promise<T>): Promise<T> {
    return this.t.handle.synthetic('mouse', fn)
  }
}

export async function refPoint(cdp: Cdp, backendNodeId: number): Promise<Point | undefined> {
  await unlessRefused(cdp.send('DOM.scrollIntoViewIfNeeded', { backendNodeId }))
  const box = await unlessRefused(cdp.send<{ quads: number[][] }>('DOM.getContentQuads', { backendNodeId }))
  const quad = box?.quads[0]
  return quad && quad.length >= 8 ? centreOf(quad) : undefined
}

export async function scrollIntoView(cdp: Cdp, backendNodeId: number): Promise<boolean> {
  return (await unlessRefused(cdp.send('DOM.scrollIntoViewIfNeeded', { backendNodeId }).then(() => true))) ?? false
}

function centreOf(quad: number[]): Point {
  let x = 0
  let y = 0
  for (let i = 0; i < 8; i += 2) {
    x += quad[i] ?? 0
    y += quad[i + 1] ?? 0
  }
  return [x / 4, y / 4]
}
