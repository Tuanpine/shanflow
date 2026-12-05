// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { TerminalText } from '../ports'
import type { ScreenLine, ScreenMirror } from './screen-mirror'
import type { TerminalEntry } from './terminal-manager'

class LineWatch {
  private readonly origin: number
  private from: number
  private seen: string | undefined

  public constructor(
    private readonly screen: ScreenMirror,
    private readonly pattern: RegExp,
    since: number | undefined
  ) {
    this.origin = since ?? screen.cursor().row
    this.from = this.origin
    this.seen = since === undefined ? screen.lines({ row: this.origin, col: 0 })[0]?.text : undefined
  }

  public matched(): boolean {
    const lines = this.screen.lines({ row: this.from, col: 0 })
    const hit = lines.some((l, i) => !(i === 0 && l.text === this.seen) && l.text.search(this.pattern) !== -1)
    this.advance(lines)
    return hit
  }

  public output(): TerminalText {
    return this.screen.excerpt({ row: this.origin, col: 0 })
  }

  private advance(lines: ScreenLine[]): void {
    const cursor = this.screen.cursor().row
    let at = this.from
    for (const l of lines) if (l.row <= cursor) at = l.row
    if (at === this.from) return
    this.from = at
    this.seen = undefined
  }
}

export function watchFor(
  e: TerminalEntry,
  pattern: RegExp,
  since: number | undefined,
  opts: { timeoutMs: number; signal: AbortSignal }
): Promise<{ matched: boolean; output: TerminalText }> {
  const watch = new LineWatch(e.screen, pattern, since)
  return new Promise((resolve) => {
    const finish = (matched: boolean): void => {
      off()
      clearTimeout(timer)
      opts.signal.removeEventListener('abort', giveUp)
      resolve({ matched, output: watch.output() })
    }
    const giveUp = (): void => finish(false)
    const check = (): void => {
      if (watch.matched()) finish(true)
      else if (e.exit || opts.signal.aborted) giveUp()
    }
    const off = e.screen.onChange(check)
    const timer = setTimeout(giveUp, opts.timeoutMs)
    opts.signal.addEventListener('abort', giveUp)
    check()
  })
}
