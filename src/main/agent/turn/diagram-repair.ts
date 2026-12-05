// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { HookCallbackMatcher } from '@anthropic-ai/claude-agent-sdk'
import { extractMermaidBlocks } from '../../diagram'
import type { DiagramCheck } from '../../ports'
import { logger } from '../../platform/logger'
import { checkSafely, type CheckDiagram } from '../diagram-tool'

const tlog = logger('agent/turn')

const STOP_HOOK_TIMEOUT_S = 30

export interface DiagramRepairDeps {
  sessionId: string
  check: CheckDiagram
  abort: AbortController
}

type InvalidCheck = Extract<DiagramCheck, { status: 'invalid' }>

export function diagramRepairHook(deps: DiagramRepairDeps): HookCallbackMatcher {
  return {
    timeout: STOP_HOOK_TIMEOUT_S,
    hooks: [
      async (input, _toolUseId, { signal }) => {
        const stopped = (): boolean => deps.abort.signal.aborted || signal.aborted
        if (input.hook_event_name !== 'Stop' || input.stop_hook_active || stopped()) return {}
        const reason = await repairReason(input.last_assistant_message ?? '', deps.check)
        if (reason === undefined || stopped()) return {}
        tlog.info(`[${deps.sessionId.slice(0, 8)}] reply has a mermaid diagram that doesn't parse — asking for a fix`)
        return { hookSpecificOutput: { hookEventName: 'Stop', additionalContext: reason } }
      }
    ]
  }
}

export async function repairReason(text: string, check: CheckDiagram): Promise<string | undefined> {
  const blocks = extractMermaidBlocks(text)
  const results = await Promise.all(blocks.map((code) => checkSafely(check, code)))
  const failures = results.flatMap((r, i) => (r.status === 'invalid' ? [failureLine(r, i, blocks.length)] : []))
  if (!failures.length) return undefined
  const ask =
    failures.length > 1 ? 'Send the corrected diagrams as mermaid blocks.' : 'Send the corrected diagram as a mermaid block.'
  return [...failures, ask].join('\n')
}

function failureLine(check: InvalidCheck, index: number, total: number): string {
  const which = total > 1 ? `Mermaid diagram ${index + 1} of ${total}` : 'The mermaid diagram'
  const at = check.line !== undefined ? ` at line ${check.line}` : ''
  return `${which} in your reply doesn't parse${at}: ${check.message}`
}
