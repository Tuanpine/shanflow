// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export type SweepTier = 'engine' | 'content' | 'host'

const TIER_ORDER: readonly SweepTier[] = ['engine', 'content', 'host']

interface SweepDisposer {
  name: string
  tier: SweepTier
  dispose: (sessionId: string) => void
}

export class SessionSweepRegistry {
  private readonly disposers: SweepDisposer[] = []

  public register(tier: SweepTier, name: string, dispose: (sessionId: string) => void): void {
    this.disposers.push({ name, tier, dispose })
  }

  public registeredNames(): string[] {
    return this.disposers.map((d) => d.name)
  }

  public sweep(sessionId: string): void {
    for (const tier of TIER_ORDER) {
      for (const d of this.disposers) if (d.tier === tier) d.dispose(sessionId)
    }
  }
}
