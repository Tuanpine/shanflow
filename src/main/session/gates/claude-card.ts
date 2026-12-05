// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export const SANDBOX_NETWORK = 'SandboxNetworkAccess'

export interface ClaudeCard {
  summary: string
  detail: string
  kind?: 'plan'
}

function summaryOf(toolName: string, input: Record<string, unknown>): string {
  if (toolName === 'Bash') return 'runs a command in your working directory'
  if (toolName === 'Write') return 'writes a file to your working directory'
  if (toolName === 'Edit' || toolName === 'MultiEdit') return 'edits a file'
  if (toolName === 'WebFetch' || toolName === 'WebSearch') return 'accesses the network'
  if (toolName === 'AskUserQuestion') {
    const n = Array.isArray(input.questions) ? input.questions.length : 0
    return n > 1 ? `asks you ${n} questions` : 'asks you a question'
  }
  if (toolName === 'ExitPlanMode') return 'proposes a plan'
  if (toolName === SANDBOX_NETWORK) return 'a sandboxed command reaches a host'
  return `uses ${toolName}`
}

function detailOf(toolName: string, input: Record<string, unknown>): string {
  if (toolName === 'AskUserQuestion' && Array.isArray(input.questions)) {
    return (input.questions as Array<Record<string, unknown>>)
      .map((q) => {
        const opts = Array.isArray(q.options)
          ? (q.options as Array<Record<string, unknown>>).map((o) => `  • ${String(o.label ?? '')}`).join('\n')
          : ''
        return [String(q.question ?? ''), opts].filter(Boolean).join('\n')
      })
      .join('\n\n')
      .slice(0, 600)
  }
  if (toolName === 'ExitPlanMode') return typeof input.plan === 'string' ? input.plan : ''
  if (typeof input.command === 'string') return `$ ${input.command}`
  if (typeof input.file_path === 'string') return String(input.file_path)
  if (typeof input.url === 'string') return String(input.url)
  if (typeof input.host === 'string') return input.host
  return JSON.stringify(input).slice(0, 200)
}

export function claudeCard(toolName: string, input: Record<string, unknown>): ClaudeCard {
  return {
    summary: `${toolName} · ${summaryOf(toolName, input)}`,
    detail: detailOf(toolName, input),
    ...(toolName === 'ExitPlanMode' ? { kind: 'plan' as const } : {})
  }
}
