// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { nextMove, PRESS_DIP_MS, type Point } from './cursorMotion'

export interface HandCursor extends Point {
  seq: number
  press: boolean
}

export interface HandView {
  at: Point | null
  ms: number
  shown: boolean
  down: boolean
  ring: (Point & { key: number }) | null
}

export const HAND_AT_REST: HandView = { at: null, ms: 0, shown: false, down: false, ring: null }

export class HandPilot {
  private at: Point | null = null
  private pending: number | null = null
  private arrival: ReturnType<typeof setTimeout> | undefined
  private dip: ReturnType<typeof setTimeout> | undefined
  private frame = 0
  private rings = 0

  public constructor(
    private readonly render: (patch: Partial<HandView>) => void,
    private readonly ack: (seq: number) => void
  ) {}

  public point(cursor: HandCursor, held: boolean, reduced: boolean): void {
    this.settle()
    if (!held) return this.ack(cursor.seq)
    const to = { x: cursor.x, y: cursor.y }
    const move = nextMove(this.at, to, reduced)
    this.at = to
    this.pending = cursor.seq
    this.render({ at: to, ms: move.ms, shown: true })
    const arrive = (): void => this.arrive(cursor, to, reduced)
    if (move.ack === 'now') arrive()
    else if (move.ack === 'frame') this.frame = requestAnimationFrame(arrive)
    else this.arrival = setTimeout(arrive, move.ms)
  }

  public release(): void {
    this.settle()
    this.at = null
    this.render({ shown: false })
  }

  public dispose(): void {
    this.settle()
    clearTimeout(this.dip)
  }

  private arrive(cursor: HandCursor, at: Point, reduced: boolean): void {
    this.pending = null
    this.ack(cursor.seq)
    if (!cursor.press) return
    this.render({ down: true, ...(reduced ? {} : { ring: { ...at, key: ++this.rings } }) })
    clearTimeout(this.dip)
    this.dip = setTimeout(() => this.render({ down: false }), PRESS_DIP_MS)
  }

  private settle(): void {
    clearTimeout(this.arrival)
    cancelAnimationFrame(this.frame)
    if (this.pending !== null) this.ack(this.pending)
    this.pending = null
  }
}
