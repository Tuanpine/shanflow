// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { query, type PermissionResult } from '@anthropic-ai/claude-agent-sdk'
import { tmpdir } from 'os'
import type { ModelId } from '@shared/protocol'
import { resolveClaudeBinary, sdkSpawnEnv } from '../env'
import { logger } from '../../platform/logger'

const slog = logger('agent/suggest')
import { resultIndicatesFailure, type SdkMessage, type SdkResultFrame } from '../messages'
import suggestYaml from '../../prompts/suggest.yaml'
import { definePromptFile } from '../../prompts/loader'

const P = definePromptFile(suggestYaml, 'suggest')

export function buildSuggestPrompt(context: string): string {
  return P.render('main', { context })
}

let inFlight: AbortController | undefined

export async function suggestNextPrompt(
  context: string,
  model: ModelId = 'sonnet'
): Promise<string | null> {
  const sdkModel = model || 'sonnet'
  inFlight?.abort()
  const abort = new AbortController()
  inFlight = abort
  const timer = setTimeout(() => abort.abort(), 15000)
  try {
    const handle = query({
      prompt: buildSuggestPrompt(context),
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
        env: sdkSpawnEnv(undefined, 'suggest'),
        canUseTool: async (): Promise<PermissionResult> => ({
          behavior: 'deny',
          message: 'No tools needed for suggestion',
          interrupt: false
        })
      }
    })
    let text = ''
    for await (const msg of handle as AsyncIterable<SdkMessage>) {
      if (msg.type === 'assistant') {
        for (const b of msg.message?.content ?? []) {
          if (b?.type === 'text' && typeof b.text === 'string') text += b.text
        }
      } else if (msg.type === 'result') {
        if (resultIndicatesFailure(msg)) {
          const r = msg as SdkResultFrame
          slog.debug(`suggestion failed at the API (${r.api_error_status ?? r.subtype}): ${r.result ?? ''}`)
          return null
        }
        break
      }
    }
    return cleanSuggestion(text)
  } catch (e) {
    slog.debug(`suggestion failed (non-critical): ${e instanceof Error ? e.message : e}`)
    return null
  } finally {
    clearTimeout(timer)
    abort.abort()
    if (inFlight === abort) inFlight = undefined
  }
}

function cleanSuggestion(text: string): string | null {
  const first = text
    .split('\n')
    .map((l) => l.trim())
    .find((l) => l.length > 0)
  if (!first) return null
  const stripped = first
    .replace(/^\s*next message:\s*/i, '')
    .replace(/^\s*(?:[DA]:|>|[-*•])\s*/i, '')
    .replace(/^["'`]+|["'`]+$/g, '')
    .trim()
  if (!stripped) return null
  if (/^\(?none\)?\.?$/i.test(stripped)) return null
  return stripped.slice(0, 160)
}
