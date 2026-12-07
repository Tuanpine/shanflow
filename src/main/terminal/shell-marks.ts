// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ScreenMirror, ScreenPin, ScreenPos } from './screen-mirror'

export interface FinishedCommand {
  start?: ScreenPos
  end: ScreenPos
  exitCode?: number
}

const exitCodeOf = (arg: string | undefined): number | undefined =>
  arg !== undefined && /^-?\d+$/.test(arg) ? Number(arg) : undefined

export const MARK_TAG = 'shanflow'

export class ShellMarks {
  public tracked = false
  public running = false
  public command: string | undefined
  public started = 0
  public finished = 0
  private startPin: ScreenPin | undefined
  private lastPins: { start?: ScreenPin; end: ScreenPin; exitCode?: number } | undefined
  private inputPin: ScreenPin | undefined
  private prompted = false

  public constructor(
    private readonly screen: ScreenMirror,
    private readonly onChange: () => void
  ) {
    screen.onOsc(133, (data) => this.mark(data))
  }

  public get start(): ScreenPos | undefined {
    return this.startPin?.pos()
  }

  public get last(): FinishedCommand | undefined {
    const l = this.lastPins
    return l && { end: l.end.pos(), ...(l.start && { start: l.start.pos() }), ...(l.exitCode !== undefined && { exitCode: l.exitCode }) }
  }

  private mark(data: string): boolean {
    const [kind, ...params] = data.split(';')
    if (params.pop() !== MARK_TAG) return true
    if (kind !== 'A' && kind !== 'B' && kind !== 'C' && kind !== 'D') return true
    const at = this.screen.cursor()
    if (kind === 'B') this.setInput(this.screen.pin(at))
    else if (kind === 'C') this.begin(at)
    else if (this.running || (kind === 'D' && this.prompted)) this.finish(at, kind === 'D' ? exitCodeOf(params[0]) : undefined)
    if (kind === 'A') this.prompted = true
    this.tracked = true
    this.onChange()
    return true
  }

  public typed(): string | undefined {
    if (this.running || !this.inputPin) return undefined
    const at = this.screen.cursor()
    return this.screen
      .lines(this.inputPin.pos(), { row: at.row, col: at.col + 1 })
      .map((l) => l.text)
      .join('\n')
      .trim()
  }

  private begin(at: ScreenPos): void {
    const typed = this.inputPin ? this.screen.lines(this.inputPin.pos(), at).map((l) => l.text.trim()) : []
    this.running = true
    this.started++
    if (this.startPin !== this.lastPins?.start) this.startPin?.dispose()
    this.startPin = this.screen.pin(at)
    this.command = typed.join(' ').trim() || undefined
  }

  private finish(at: ScreenPos, exitCode: number | undefined): void {
    this.lastPins?.end.dispose()
    if (this.lastPins?.start !== this.startPin) this.lastPins?.start?.dispose()
    this.lastPins = {
      end: this.screen.pin(at),
      ...(this.running && this.startPin && { start: this.startPin }),
      ...(exitCode !== undefined && { exitCode })
    }
    this.running = false
    this.command = undefined
    this.setInput(undefined)
    this.finished++
  }

  private setInput(pin: ScreenPin | undefined): void {
    this.inputPin?.dispose()
    this.inputPin = pin
  }
}
