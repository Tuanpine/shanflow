// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ScreenMirror, ScreenPos } from './screen-mirror'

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
  public start: ScreenPos | undefined
  public last: FinishedCommand | undefined
  private input: ScreenPos | undefined
  private prompted = false

  public constructor(
    private readonly screen: ScreenMirror,
    private readonly onChange: () => void
  ) {
    screen.onOsc(133, (data) => this.mark(data))
  }

  private mark(data: string): boolean {
    const [kind, ...params] = data.split(';')
    if (params.pop() !== MARK_TAG) return true
    if (kind !== 'A' && kind !== 'B' && kind !== 'C' && kind !== 'D') return true
    const at = this.screen.cursor()
    if (kind === 'B') this.input = at
    else if (kind === 'C') this.begin(at)
    else if (this.running || (kind === 'D' && this.prompted)) this.finish(at, kind === 'D' ? exitCodeOf(params[0]) : undefined)
    if (kind === 'A') this.prompted = true
    this.tracked = true
    this.onChange()
    return true
  }

  public typed(): string | undefined {
    if (this.running || !this.input) return undefined
    const at = this.screen.cursor()
    return this.screen
      .lines(this.input, { row: at.row, col: at.col + 1 })
      .map((l) => l.text)
      .join('\n')
      .trim()
  }

  private begin(at: ScreenPos): void {
    const typed = this.input ? this.screen.lines(this.input, at).map((l) => l.text.trim()) : []
    this.running = true
    this.started++
    this.start = at
    this.command = typed.join(' ').trim() || undefined
  }

  private finish(at: ScreenPos, exitCode: number | undefined): void {
    this.last = {
      end: at,
      ...(this.running && this.start && { start: this.start }),
      ...(exitCode !== undefined && { exitCode })
    }
    this.running = false
    this.command = undefined
    this.input = undefined
    this.finished++
  }
}
