// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentEngine, RunWhy } from '@shared/protocol'
import type { TurnFacts } from './schedule-types'

type Hold = Extract<RunWhy, { kind: 'signed-out' | 'usage-limit' }>

const isHold = (why: RunWhy | undefined): why is Hold => why?.kind === 'signed-out' || why?.kind === 'usage-limit'

export class EngineHolds {
  private readonly holds = new Map<AgentEngine, Hold>()

  public constructor(private readonly now: () => number) {}

  public feed(facts: TurnFacts): void {
    if (facts.outcome === 'done') this.holds.delete(facts.engine)
    else if (isHold(facts.why)) this.holds.set(facts.engine, facts.why)
  }

  public heldFor(engine: AgentEngine): RunWhy | undefined {
    const hold = this.holds.get(engine)
    const resetsAt = hold?.kind === 'usage-limit' ? hold.resetsAt : undefined
    return resetsAt !== undefined && this.now() >= resetsAt ? undefined : hold
  }
}
