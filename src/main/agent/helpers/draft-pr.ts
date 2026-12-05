// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { query, type PermissionResult } from '@anthropic-ai/claude-agent-sdk'
import { tmpdir } from 'os'
import type { ModelId } from '@shared/protocol'
import { resolveClaudeBinary, sdkSpawnEnv } from '../env'
import { logger } from '../../platform/logger'
import { resultIndicatesFailure, type SdkMessage, type SdkResultFrame } from '../messages'
import draftPrYaml from '../../prompts/draft-pr.yaml'
import { definePromptFile } from '../../prompts/loader'

const dlog = logger('agent/draft-pr')

const P = definePromptFile(draftPrYaml, 'draft-pr')

export function buildDraftPrPrompt(ctx: { diff: string; recentSubjects: string[] }): string {
  const subjects = ctx.recentSubjects.length
    ? ctx.recentSubjects.map((s) => `- ${s}`).join('\n')
    : P.render('no-subjects')
  const diff = ctx.diff.trim() || P.render('no-diff')
  return P.render('main', { subjects, diff })
}

function cleanTitle(line: string): string {
  return line
    .trim()
    .replace(/^#+\s*/, '')
    .replace(/^title:\s*/i, '')
    .replace(/^["']|["']$/g, '')
    .trim()
}

function parsePr(text: string): { title: string; body: string } | null {
  let out = text.trim()
  if (!out) return null
  out = out.replace(/^```[a-z]*\n?/i, '').replace(/\n?```$/i, '').trim()
  const nl = out.indexOf('\n')
  const title = cleanTitle(nl === -1 ? out : out.slice(0, nl))
  const body = nl === -1 ? '' : out.slice(nl + 1).trim()
  return title ? { title, body } : null
}

const PR_SCHEMA: Record<string, unknown> = {
  type: 'object',
  properties: {
    title: { type: 'string', description: 'A concise PR title — one line, no markdown heading.' },
    body: { type: 'string', description: 'The PR description in markdown; empty string if there is none.' }
  },
  required: ['title'],
  additionalProperties: false
}

function fromStructuredPr(structured: unknown): { title: string; body: string } | null {
  if (typeof structured !== 'object' || structured === null) return null
  const o = structured as Record<string, unknown>
  const title = typeof o.title === 'string' ? cleanTitle(o.title) : ''
  if (!title) return null
  return { title, body: typeof o.body === 'string' ? o.body.trim() : '' }
}

export async function draftPr(
  ctx: { diff: string; recentSubjects: string[] },
  model: ModelId = 'haiku'
): Promise<{ title: string; body: string; costUsd: number } | null> {
  const sdkModel = model || 'haiku'
  const abort = new AbortController()
  const timer = setTimeout(() => abort.abort(), 20000)
  try {
    const handle = query({
      prompt: buildDraftPrPrompt(ctx),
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
        outputFormat: { type: 'json_schema', schema: PR_SCHEMA },
        canUseTool: async (): Promise<PermissionResult> => ({
          behavior: 'deny',
          message: 'No tools needed for a PR draft',
          interrupt: false
        })
      }
    })
    let text = ''
    let costUsd = 0
    let structured: unknown
    for await (const msg of handle as AsyncIterable<SdkMessage>) {
      if (msg.type === 'assistant') {
        for (const b of msg.message?.content ?? []) {
          if (b?.type === 'text' && typeof b.text === 'string') text += b.text
        }
      } else if (msg.type === 'result') {
        const r = msg as SdkResultFrame
        if (typeof r.total_cost_usd === 'number') costUsd = r.total_cost_usd
        structured = r.structured_output
        if (resultIndicatesFailure(msg)) {
          dlog.debug(`PR draft failed at the API (${r.api_error_status ?? r.subtype}): ${r.result ?? ''}`)
          return null
        }
        break
      }
    }
    const parsed = fromStructuredPr(structured) ?? parsePr(text)
    return parsed ? { ...parsed, costUsd } : null
  } catch (e) {
    dlog.debug(`PR draft failed (non-critical): ${e instanceof Error ? e.message : e}`)
    return null
  } finally {
    clearTimeout(timer)
    abort.abort()
  }
}
