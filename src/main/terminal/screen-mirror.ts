// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import xtermHeadless, { type IMarker, type Terminal } from '@xterm/headless'
import type { TerminalText } from '../ports'
import { capLines } from './terminal-text'

const { Terminal: HeadlessTerminal } = xtermHeadless

export interface ScreenPos {
  row: number
  col: number
}

export interface ScreenLine {
  row: number
  text: string
}

export interface ScreenPin {
  pos(): ScreenPos
  dispose(): void
}

type Buffer = Terminal['buffer']['normal']

const SCROLLBACK = 2000

export class ScreenMirror {
  private readonly term: Terminal
  private readonly buffers: Terminal['buffer']
  private anchor: IMarker
  private anchorRow = 0
  private readonly listeners = new Set<() => void>()
  private disposed = false

  public constructor(cols: number, rows: number) {
    this.term = new HeadlessTerminal({ cols, rows, scrollback: SCROLLBACK, allowProposedApi: true })
    this.buffers = this.term.buffer
    this.anchor = this.term.registerMarker(0)!
    this.term.onScroll(() => this.keepAnchor())
  }

  public write(data: string): void {
    if (!this.disposed) this.term.write(data, () => this.changed())
  }

  public resize(cols: number, rows: number): void {
    if (!this.disposed) this.term.resize(cols, rows)
  }

  public settled(): Promise<void> {
    return this.disposed ? Promise.resolve() : new Promise((resolve) => this.term.write('', resolve))
  }

  public onOsc(ident: number, handler: (data: string) => boolean): void {
    this.term.parser.registerOscHandler(ident, handler)
  }

  public onChange(listener: () => void): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  public changed(): void {
    for (const listener of [...this.listeners]) listener()
  }

  public cursor(): ScreenPos {
    const b = this.buffers.normal
    return { row: this.offset() + b.baseY + b.cursorY, col: b.cursorX }
  }

  public pin(at: ScreenPos): ScreenPin {
    const marker = this.disposed ? undefined : this.term.registerMarker(at.row - this.cursor().row)
    if (!marker) return { pos: () => at, dispose: () => {} }
    return {
      pos: () => (marker.isDisposed ? at : { row: this.offset() + marker.line, col: at.col }),
      dispose: () => marker.dispose()
    }
  }

  public lines(from: ScreenPos, to?: ScreenPos): ScreenLine[] {
    const b = this.buffers.normal
    const off = this.offset()
    const last = Math.min(to ? to.row - off : this.lastRow(b), b.length - 1)
    const out: ScreenLine[] = []
    for (let y = Math.max(0, from.row - off); y <= last; y++) {
      const line = b.getLine(y)
      if (!line) break
      const wrapsOn = y < last && b.getLine(y + 1)?.isWrapped === true
      const end = to && y === last ? to.col : undefined
      const text = line.translateToString(!wrapsOn, y === from.row - off ? from.col : 0, end)
      const prev = out.at(-1)
      if (line.isWrapped && prev) prev.text += text
      else out.push({ row: off + y, text })
    }
    while (out.length && !out.at(-1)?.text.trim()) out.pop()
    return out
  }

  public read(count: number, since = 0): TerminalText {
    const cursor = this.cursor().row
    if (this.buffers.active.type === 'alternate') return capLines(this.screenRows(), cursor)
    const lines = this.text({ row: since, col: 0 })
    const shown = lines.slice(Math.max(0, lines.length - count))
    return capLines(shown, cursor, this.lost(since) + lines.length - shown.length)
  }

  public excerpt(from: ScreenPos, to?: ScreenPos): TerminalText {
    return capLines(this.text(from, to), this.cursor().row, this.lost(from.row))
  }

  public dispose(): void {
    this.disposed = true
    this.listeners.clear()
    this.term.dispose()
  }

  private text(from: ScreenPos, to?: ScreenPos): string[] {
    return this.lines(from, to).map((l) => l.text)
  }

  private lost(row: number): number {
    return Math.max(0, this.offset() - row)
  }

  private screenRows(): string[] {
    const b = this.buffers.active
    const rows: string[] = []
    for (let y = 0; y < this.term.rows; y++) rows.push(b.getLine(y)?.translateToString(true) ?? '')
    while (rows.length && !rows.at(-1)?.trim()) rows.pop()
    return rows
  }

  private lastRow(b: Buffer): number {
    const cursorRow = b.baseY + b.cursorY
    for (let y = b.length - 1; y > cursorRow; y--) if (b.getLine(y)?.translateToString(true)) return y
    return cursorRow
  }

  private offset(): number {
    return this.anchorRow - this.anchor.line
  }

  private keepAnchor(): void {
    if (this.anchor.line >= this.buffers.normal.baseY) return
    const next = this.term.registerMarker(0)
    if (!next) return
    this.anchorRow = this.offset() + next.line
    this.anchor.dispose()
    this.anchor = next
  }
}
