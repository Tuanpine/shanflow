// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { Point } from '../cursorMotion'

export class HoverProbe<T> {
  private busy = false
  private next: Point | null = null
  private gen = 0

  public constructor(
    private readonly read: (p: Point) => Promise<T>,
    private readonly show: (result: T) => void
  ) {}

  public move(p: Point): void {
    this.next = p
    if (!this.busy) void this.pump()
  }

  public cancel(): void {
    this.next = null
    this.gen++
  }

  private async pump(): Promise<void> {
    this.busy = true
    while (this.next) {
      const p = this.next
      this.next = null
      const gen = this.gen
      const result = await this.read(p).catch(() => undefined)
      if (gen === this.gen && !this.next && result !== undefined) this.show(result)
    }
    this.busy = false
  }
}
