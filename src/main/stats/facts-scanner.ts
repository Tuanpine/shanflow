// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { loadFileFacts, type CompactFacts, type FactsFile } from './facts-cache'

export interface FactsScanner {
  scan(file: FactsFile): Promise<CompactFacts>
}

export class InProcessFactsScanner implements FactsScanner {
  private tail: Promise<unknown> = Promise.resolve()

  public constructor(private readonly cacheDir: string | null) {}

  public scan(file: FactsFile): Promise<CompactFacts> {
    const run = this.tail.then(() => loadFileFacts(file, this.cacheDir))
    this.tail = run.catch(() => undefined)
    return run
  }
}
