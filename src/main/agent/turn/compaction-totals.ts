// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export class CompactionTotals {
  private readonly reported = new Map<string, number>()
  private readonly dropped = new Map<string, number>()

  public constructor(private readonly droppedFor: (agentId: string) => number) {}

  public total(agentId: string, reported: number): number {
    const prev = this.reported.get(agentId)
    this.reported.set(agentId, reported)
    if (prev === undefined || reported < prev) this.dropped.set(agentId, this.droppedFor(agentId))
    return reported + this.droppedOf(agentId)
  }

  public droppedOf(agentId: string): number {
    return this.dropped.get(agentId) ?? 0
  }

  public droppedSum(): number {
    let sum = 0
    for (const n of this.dropped.values()) sum += n
    return sum
  }
}
