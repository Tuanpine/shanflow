// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export interface ThinkingBlock {
  text: string
  ms: number
}

export class ThinkingAccumulator {
  private openAt = 0
  private blockText = ''
  private banked: ThinkingBlock[] = []

  public open(): void {
    this.openAt = Date.now()
    this.blockText = ''
  }

  public delta(chunk: string): void {
    this.blockText += chunk
  }

  public close(): ThinkingBlock | undefined {
    return this.settleOpenBlock()
  }

  public settleOpenBlock(): ThinkingBlock | undefined {
    if (!this.openAt) return undefined
    const block = { text: this.blockText, ms: Date.now() - this.openAt }
    this.banked.push(block)
    this.openAt = 0
    this.blockText = ''
    return block
  }

  public reset(): void {
    this.openAt = 0
    this.blockText = ''
    this.banked = []
  }

  public clearBanked(): void {
    this.banked = []
  }

  public blocks(): readonly ThinkingBlock[] {
    return this.banked
  }
}
