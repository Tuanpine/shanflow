// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { McpApproval, McpApprovalRecord, McpDecision } from '../ports'

export const NO_APPROVAL: McpApproval = { approved: [], rejected: [], approveAll: null }

const REVALIDATE_AFTER_MS = 2_000

export class McpApprovalCache {
  private readonly known = new Map<string, McpApproval>()
  private readonly reads = new Map<string, { at: number; read: Promise<McpApproval> }>()
  private readonly untilQuit = new Map<string, Set<string>>()
  private readonly decisions = new Map<string, number>()

  public constructor(private readonly record: McpApprovalRecord | undefined) {}

  public current(projectPath: string): McpApproval {
    void this.refresh(projectPath)
    return this.withUntilQuit(projectPath, this.known.get(projectPath) ?? NO_APPROVAL)
  }

  public async refresh(projectPath: string): Promise<McpApproval> {
    return this.withUntilQuit(projectPath, await this.readRecord(projectPath))
  }

  public async decide(projectPath: string, name: string, decision: McpDecision): Promise<McpApproval> {
    this.record?.decide(projectPath, name, decision)
    const held = this.untilQuit.get(projectPath) ?? new Set<string>()
    if (decision === 'approve') held.add(name)
    else held.delete(name)
    this.untilQuit.set(projectPath, held)
    this.decisions.set(projectPath, (this.decisions.get(projectPath) ?? 0) + 1)
    this.reads.delete(projectPath)
    return this.refresh(projectPath)
  }

  private readRecord(projectPath: string): Promise<McpApproval> {
    const record = this.record
    if (!record) return Promise.resolve(NO_APPROVAL)
    const pending = this.reads.get(projectPath)
    if (pending && Date.now() - pending.at <= REVALIDATE_AFTER_MS) return pending.read
    const decision = this.decisions.get(projectPath) ?? 0
    const read = record.read(projectPath).then(
      (approval) => {
        if ((this.decisions.get(projectPath) ?? 0) === decision) this.known.set(projectPath, approval)
        return approval
      },
      () => this.known.get(projectPath) ?? NO_APPROVAL
    )
    this.reads.set(projectPath, { at: Date.now(), read })
    return read
  }

  private withUntilQuit(projectPath: string, approval: McpApproval): McpApproval {
    if (approval.approveAll) return approval
    const held = [...(this.untilQuit.get(projectPath) ?? [])].filter(
      (n) => !approval.approved.includes(n) && !approval.rejected.includes(n)
    )
    return held.length ? { ...approval, approved: [...approval.approved, ...held], untilQuit: held } : approval
  }
}
