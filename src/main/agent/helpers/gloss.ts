// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { query, type PermissionResult } from '@anthropic-ai/claude-agent-sdk'
import { tmpdir } from 'os'
import type { ModelId } from '@shared/protocol'
import { resolveClaudeBinary, sdkSpawnEnv } from '../env'
import { logger } from '../../platform/logger'
import { resultIndicatesFailure, type SdkMessage, type SdkResultFrame } from '../messages'
import glossYaml from '../../prompts/gloss.yaml'
import { definePromptFile } from '../../prompts/loader'

const glog = logger('agent/gloss')

const P = definePromptFile(glossYaml, 'gloss')

export interface GlossInput {
  diff: string
  prompt: string
}

export function buildGlossPrompt(input: GlossInput): string {
  const prompt = input.prompt.trim() || P.render('no-prompt')
  const diff = input.diff.trim() || P.render('no-diff')
  return P.render('main', { prompt, diff })
}

function clean(text: string): string | null {
  let out = text.trim()
  if (!out) return null
  out = out.replace(/^```[a-z]*\n?/i, '').replace(/\n?```$/i, '').trim()
  out = out.replace(/^summary:\s*/i, '').trim()
  return out || null
}

export async function generateGloss(
  input: GlossInput,
  model: ModelId = 'haiku'
): Promise<{ text: string; costUsd: number } | null> {
  const sdkModel = model || 'haiku'
  const abort = new AbortController()
  const timer = setTimeout(() => abort.abort(), 30000)
  try {
    const handle = query({
      prompt: buildGlossPrompt(input),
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
        env: sdkSpawnEnv(undefined, 'gloss'),
        canUseTool: async (): Promise<PermissionResult> => ({
          behavior: 'deny',
          message: 'No tools needed for a change-point summary',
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
          glog.debug(`gloss failed at the API (${r.api_error_status ?? r.subtype}): ${r.result ?? ''}`)
          return null
        }
        break
      }
    }
    const cleaned = clean(text)
    glog.debug(`gloss ok: ${cleaned ? `${cleaned.length} chars` : 'empty'}, cost=${costUsd.toFixed(5)}`)
    return cleaned ? { text: cleaned, costUsd } : null
  } catch (e) {
    glog.debug(`gloss failed (non-critical): ${e instanceof Error ? e.message : e}`)
    return null
  } finally {
    clearTimeout(timer)
    abort.abort()
  }
}
