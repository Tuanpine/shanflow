// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { query, type PermissionResult } from '@anthropic-ai/claude-agent-sdk'
import { tmpdir } from 'os'
import type { ModelId, RecapMode } from '@shared/protocol'
import { resolveClaudeBinary, sdkSpawnEnv } from '../env'
import { logger } from '../../platform/logger'
import { resultIndicatesFailure, type SdkMessage, type SdkResultFrame } from '../messages'
import recapYaml from '../../prompts/recap.yaml'
import { definePromptFile } from '../../prompts/loader'

const rlog = logger('agent/recap')

const P = definePromptFile(recapYaml, 'recap')

export interface RecapInput {
  mode: RecapMode
  diff: string
  files: string[]
  prompts: string[]
}

export function buildRecapPrompt(input: RecapInput): string {
  const files = input.files.length ? input.files.join('\n') : P.render('no-changed-files')
  const prompts = input.prompts.length
    ? input.prompts.map((p) => `- ${p}`).join('\n')
    : P.render('no-prompts')
  const diff = input.diff.trim() || P.render('no-diff')
  return P.render('main', {
    modeInstruction: P.render(`mode-${input.mode}`),
    sharedRules: P.render('shared-rules'),
    prompts,
    files,
    diff
  })
}

function clean(text: string): string | null {
  let out = text.trim()
  if (!out) return null
  out = out.replace(/^```[a-z]*\n?/i, '').replace(/\n?```$/i, '').trim()
  out = out.replace(/^recap:\s*/i, '').trim()
  return out || null
}

export async function recapChanges(
  input: RecapInput,
  model: ModelId = 'haiku'
): Promise<{ text: string; costUsd: number } | null> {
  const sdkModel = model || 'haiku'
  const abort = new AbortController()
  const timer = setTimeout(() => abort.abort(), 30000)
  try {
    const handle = query({
      prompt: buildRecapPrompt(input),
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
        env: sdkSpawnEnv(undefined, 'recap'),
        canUseTool: async (): Promise<PermissionResult> => ({
          behavior: 'deny',
          message: 'No tools needed for a session recap',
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
          rlog.debug(`recap failed at the API (${r.api_error_status ?? r.subtype}): ${r.result ?? ''}`)
          return null
        }
        break
      }
    }
    const cleaned = clean(text)
    rlog.debug(`recap ok: mode=${input.mode}, ${cleaned ? `${cleaned.length} chars` : 'empty'}, cost=${costUsd.toFixed(5)}`)
    return cleaned ? { text: cleaned, costUsd } : null
  } catch (e) {
    rlog.debug(`recap failed (non-critical): ${e instanceof Error ? e.message : e}`)
    return null
  } finally {
    clearTimeout(timer)
    abort.abort()
  }
}
