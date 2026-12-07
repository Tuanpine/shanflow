// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { query, type PermissionResult } from '@anthropic-ai/claude-agent-sdk'
import { tmpdir } from 'os'
import type { ModelId } from '@shared/protocol'
import { resolveClaudeBinary, sdkSpawnEnv } from '../env'
import { logger } from '../../platform/logger'
import { resultIndicatesFailure, type SdkMessage, type SdkResultFrame } from '../messages'
import { buildDraftPrompt, cleanMessage } from '../../prompts/drafts'

const dlog = logger('agent/draft-commit')

export async function draftCommitMessage(
  ctx: { diff: string; recentSubjects: string[] },
  model: ModelId = 'haiku'
): Promise<{ message: string; costUsd: number } | null> {
  const sdkModel = model || 'haiku'
  const abort = new AbortController()
  const timer = setTimeout(() => abort.abort(), 20000)
  try {
    const handle = query({
      prompt: buildDraftPrompt(ctx),
      options: {
        cwd: tmpdir(),
        model: sdkModel,
        includePartialMessages: false,
        thinking: { type: 'disabled' },
        persistSession: false,
        tools: [],
        settingSources: [],
        strictMcpConfig: true,
        mcpServers: {},
        abortController: abort,
        pathToClaudeCodeExecutable: resolveClaudeBinary(),
        env: sdkSpawnEnv(undefined, 'draft'),
        canUseTool: async (): Promise<PermissionResult> => ({
          behavior: 'deny',
          message: 'No tools needed for a commit-message draft',
          interrupt: false
        })
      }
    })
    let text = ''
    let costUsd = 0
    for await (const msg of handle as AsyncIterable<SdkMessage>) {
      if (msg.type === 'assistant') {
        for (const b of msg.message?.content ?? []) {
          if (b?.type === 'text' && typeof b.text === 'string') text += b.text
        }
      } else if (msg.type === 'result') {
        const r = msg as SdkResultFrame
        if (typeof r.total_cost_usd === 'number') costUsd = r.total_cost_usd
        if (resultIndicatesFailure(msg)) {
          dlog.debug(`draft failed at the API (${r.api_error_status ?? r.subtype}): ${r.result ?? ''}`)
          return null
        }
        break
      }
    }
    const message = cleanMessage(text)
    return message ? { message, costUsd } : null
  } catch (e) {
    dlog.debug(`commit draft failed (non-critical): ${e instanceof Error ? e.message : e}`)
    return null
  } finally {
    clearTimeout(timer)
    abort.abort()
  }
}
