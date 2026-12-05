// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { DELTA_COALESCE_MS } from '../platform/delta-coalescer'

export class AsideDeltas {
  private held = ''
  private timer: NodeJS.Timeout | undefined

  public constructor(
    private readonly send: (text: string) => void,
    private readonly windowMs = DELTA_COALESCE_MS
  ) {}

  public push(text: string): void {
    this.held += text
    if (this.timer) return
    this.timer = setTimeout(() => this.flush(), this.windowMs)
    this.timer.unref?.()
  }

  public close(): void {
    clearTimeout(this.timer)
    this.timer = undefined
    this.held = ''
  }

  private flush(): void {
    this.timer = undefined
    const text = this.held
    this.held = ''
    if (text) this.send(text)
  }
}
