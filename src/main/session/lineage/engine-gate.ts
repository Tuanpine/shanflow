// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentEngine, EngineUnavailableReason, PlanUsageBucket } from '@shared/protocol'
import type { Ports } from '../../ports'

type EngineGatePorts = Pick<Ports, 'codexEngine' | 'planUsageCache'>

export class EngineGate {
  public constructor(private readonly ports: EngineGatePorts) {}

  public async unavailable(engine: AgentEngine): Promise<EngineUnavailableReason | undefined> {
    return engine === 'codex' ? this.codex() : this.claude()
  }

  private claude(): EngineUnavailableReason | undefined {
    const usage = this.ports.planUsageCache?.get()?.usage
    const now = Date.now()
    const walled = (b: PlanUsageBucket | null | undefined): boolean =>
      !!b && b.utilization >= 100 && Date.parse(b.resetsAt) > now
    return walled(usage?.fiveHour) || walled(usage?.sevenDay) ? 'limit' : undefined
  }

  private async codex(): Promise<EngineUnavailableReason | undefined> {
    const codex = this.ports.codexEngine
    if (!codex) return 'missing'
    try {
      const { state } = await codex.auth()
      if (state === 'missing' || state === 'unsupported' || state === 'cant-start') return 'missing'
      if (state === 'signed-out' || state === 'rejected') return 'signed-out'
      return (await codex.limits())?.reached ? 'limit' : undefined
    } catch {
      return 'missing'
    }
  }
}
