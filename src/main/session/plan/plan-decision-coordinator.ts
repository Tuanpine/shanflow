// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentEvent, PermissionMode, PlanDecision, PlanExitMode, PlanRecord } from '@shared/protocol'
import { PLAN_APPROVED_LATER, type PlanGateResolution } from '../gates/permission-broker'
import type { PlanDecisionEntry } from '../../transcript/plan-decision-sidecar'

export interface PlanDecisionHost {
  resolvePlanGate(requestId: string, allow: boolean): PlanGateResolution | undefined
  wasPlanGated(sessionId: string, toolUseId: string): boolean
  applyLiveMode(sessionId: string, mode: PlanExitMode): void
  persistMode(sessionId: string, mode: PlanExitMode): void
  currentMode(sessionId: string): PermissionMode
  agentSessionId(sessionId: string): string | undefined
  recordDecision(agentSessionId: string, entry: PlanDecisionEntry): void
  emit(event: AgentEvent): void
  sendPrompt(sessionId: string, prompt: string): Promise<unknown>
}

export class PlanDecisionCoordinator {
  public constructor(private readonly host: PlanDecisionHost) {}

  public answerPlanDecision(requestId: string, decision: PlanDecision): void {
    if (decision.kind === 'keep-planning') {
      this.host.resolvePlanGate(requestId, false)
      return
    }
    const res = this.host.resolvePlanGate(requestId, true)
    if (!res) return
    this.host.applyLiveMode(res.sessionId, decision.mode)
    this.host.persistMode(res.sessionId, decision.mode)
    this.record({ sessionId: res.sessionId, toolUseId: res.toolUseId, plan: res.plan, mode: decision.mode, resolution: 'approved' })
    if (res.held) void this.host.sendPrompt(res.sessionId, PLAN_APPROVED_LATER)
  }

  public onExitPlanModeResolved(sessionId: string, toolUseId: string, plan: string): void {
    if (this.host.wasPlanGated(sessionId, toolUseId)) return
    this.record({ sessionId, toolUseId, plan, mode: this.host.currentMode(sessionId), resolution: 'auto' })
  }

  private record(input: {
    sessionId: string
    toolUseId: string
    plan: string
    mode: PermissionMode
    resolution: PlanRecord['resolution']
  }): void {
    const { sessionId, toolUseId, plan, mode, resolution } = input
    const at = Date.now()
    const agentSessionId = this.host.agentSessionId(sessionId)
    if (agentSessionId) this.host.recordDecision(agentSessionId, { toolUseId, mode, resolution, at })
    this.host.emit({ type: 'plan.decided', sessionId, record: { plan, mode, resolution, at } })
  }
}
