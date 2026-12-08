// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export class RunTitle {
  private give!: (title: string | null) => void
  public readonly named = new Promise<string | null>((resolve) => (this.give = resolve))

  public heard(title: string | null | undefined): void {
    const trimmed = title?.trim()
    if (trimmed) this.give(trimmed)
  }

  public ended(): void {
    this.give(null)
  }
}
