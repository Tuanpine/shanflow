// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
const AGENT_ID_IN_RESULT = /\bagentId:\s*([A-Za-z0-9_-]+)/

export function looksLikeAgentId(value: string): boolean {
  return /^[0-9a-f]{12,}$/.test(value)
}

export class AgentNames {
  private readonly pendingByToolUse = new Map<string, string>()
  private readonly titleById = new Map<string, string>()

  public onToolUse(toolName: string, toolUseId: string, input: Record<string, unknown> | undefined): void {
    if (toolName !== 'Task' && toolName !== 'Agent') return
    const title = input?.name ?? input?.description
    if (typeof title === 'string' && title) this.pendingByToolUse.set(toolUseId, title)
  }

  public clearPending(): void {
    this.pendingByToolUse.clear()
  }

  public onToolResult(toolUseId: string, resultText: string): void {
    const title = this.pendingByToolUse.get(toolUseId)
    if (title === undefined) return
    this.pendingByToolUse.delete(toolUseId)
    const m = AGENT_ID_IN_RESULT.exec(resultText)
    if (m) this.titleById.set(m[1]!, title)
  }

  public readonly resolve = (id: string): string =>
    this.titleById.get(id) ?? (looksLikeAgentId(id) ? `agent ${id.slice(0, 8)}` : id)
}
