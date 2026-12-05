// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { query, type McpSdkServerConfigWithInstance, type PermissionResult } from '@anthropic-ai/claude-agent-sdk'
import { tmpdir } from 'os'
import type { ModelId, SmartRunAnswerOption } from '@shared/protocol'
import { resolveClaudeBinary, sdkSpawnEnv } from '../env'
import { logger } from '../../platform/logger'
import { resultIndicatesFailure, type SdkMessage, type SdkResultFrame } from '../messages'
import {
  collectFingerprint,
  fingerprintBlock,
  fingerprintCandidates
} from '../../smart-run/fingerprint'
import { staysInside } from '../../smart-run/read-fence'
import { gatesOf } from '../../smart-run/risk'
import { isRunType } from '../../smart-run/run-type'
import type { AgentFrame, SmartRunAgentHooks, SmartRunAnalysis, SmartRunAssist, SmartRunContract } from '../../smart-run/advisor'
import { agentToolOf, RUN_TOOL_NAMES, RUN_TOOLS_SERVER, runToolsServer } from './smartrun-tools'
import smartrunYaml from '../../prompts/smartrun-analyze.yaml'
import { definePromptFile } from '../../prompts/loader'

export type { SmartRunAnalysis, SmartRunAssist, SmartRunContract } from '../../smart-run/advisor'

const alog = logger('agent/smartrun')

const P = definePromptFile(smartrunYaml, 'smartrun-analyze')

export interface PromptGrounding {
  facts: string
  platform: NodeJS.Platform
}

const READ_TOOLS = ['Read', 'Glob', 'Grep']

const INSPECT_MAX_TURNS = 12

export const HELPER_ENV = { CLAUDE_CODE_DISABLE_AUTO_MEMORY: '1' }

function factsBlockOf(facts: string): string {
  return facts ? `${P.render('facts-block', { facts })}\n` : ''
}

const JSON_FENCE = '```json'

function heldTail(text: string): number {
  for (let k = Math.min(JSON_FENCE.length - 1, text.length); k > 0; k--) if (text.endsWith(JSON_FENCE.slice(0, k))) return k
  return 0
}

export class FenceGate {
  private full = ''
  private sent = 0
  private closed = false

  constructor(private readonly onDelta: (text: string) => void) {}

  push(text: string): void {
    if (this.closed) return
    this.full += text
    const fence = this.full.indexOf(JSON_FENCE, this.sent)
    if (fence >= 0) this.closed = true
    const safeEnd = fence >= 0 ? fence : this.full.length - heldTail(this.full)
    if (safeEnd > this.sent) {
      this.onDelta(this.full.slice(this.sent, safeEnd))
      this.sent = safeEnd
    }
  }
}

interface HelperQuery {
  prompt: string
  model: ModelId
  projectPath?: string
  timeoutMs: number
  maxTurns?: number
  signal?: AbortSignal | undefined
  onDelta?: (text: string) => void
  onTool?: (name: string, input: Record<string, unknown>) => void
  runTools?: McpSdkServerConfigWithInstance
  outputFormat?: { type: 'json_schema'; schema: Record<string, unknown> }
  what: string
}

interface HelperReply {
  text: string
  structured?: unknown
}

async function runHelperQuery(q: HelperQuery): Promise<HelperReply | null> {
  const abort = new AbortController()
  const timer = setTimeout(() => abort.abort(), q.timeoutMs)
  if (q.signal?.aborted) abort.abort()
  else q.signal?.addEventListener('abort', () => abort.abort(), { once: true })
  const gate = q.onDelta ? new FenceGate(q.onDelta) : null
  try {
    const handle = query({
      prompt: q.prompt,
      options: {
        cwd: q.projectPath ?? tmpdir(),
        model: q.model || 'haiku',
        includePartialMessages: gate !== null,
        thinking: { type: 'disabled' },
        persistSession: false,
        settingSources: [],
        strictMcpConfig: true,
        mcpServers: q.runTools ? { [RUN_TOOLS_SERVER]: q.runTools } : {},
        ...(q.maxTurns ? { maxTurns: q.maxTurns } : {}),
        ...(q.outputFormat ? { outputFormat: q.outputFormat } : {}),
        abortController: abort,
        pathToClaudeCodeExecutable: resolveClaudeBinary(),
        env: sdkSpawnEnv(HELPER_ENV, 'classify'),
        tools: READ_TOOLS,
        canUseTool: async (toolName, input): Promise<PermissionResult> => {
          if (q.runTools && RUN_TOOL_NAMES.includes(toolName)) return { behavior: 'allow', updatedInput: input }
          if (!q.projectPath || !READ_TOOLS.includes(toolName)) {
            return {
              behavior: 'deny',
              message: 'This flow is read-only — it proposes, it never runs what it finds.',
              interrupt: false
            }
          }
          return staysInside(q.projectPath, input)
            ? { behavior: 'allow', updatedInput: input }
            : {
                behavior: 'deny',
                message: `This analysis is scoped to the project at ${q.projectPath} — read only inside it.`,
                interrupt: false
              }
        }
      }
    })
    let text = ''
    let structured: unknown
    for await (const msg of handle as AsyncIterable<SdkMessage>) {
      if (msg.type === 'assistant') {
        for (const b of msg.message?.content ?? []) {
          if (b?.type === 'text' && typeof b.text === 'string') text += b.text
          else if (b?.type === 'tool_use' && typeof b.name === 'string') q.onTool?.(b.name, (b.input ?? {}) as Record<string, unknown>)
        }
      } else if (msg.type === 'stream_event') {
        const delta = msg.event?.type === 'content_block_delta' ? msg.event.delta : undefined
        if (delta?.type === 'text_delta' && typeof delta.text === 'string') gate?.push(delta.text)
      } else if (msg.type === 'result') {
        const r = msg as SdkResultFrame
        structured = r.structured_output
        if (resultIndicatesFailure(msg)) {
          alog.debug(`${q.what} failed at the API (${r.api_error_status ?? r.subtype}): ${r.result ?? ''}`)
          return null
        }
        break
      }
    }
    return { text, structured }
  } catch (e) {
    alog.debug(`${q.what} failed (non-critical): ${e instanceof Error ? e.message : e}`)
    return null
  } finally {
    clearTimeout(timer)
    abort.abort()
  }
}

function parseJsonTail(reply: string): Record<string, unknown> | null {
  const blocks = [...reply.matchAll(/```json\s*([\s\S]*?)```/g)]
  const tail = blocks[blocks.length - 1]?.[1]
  if (!tail) return null
  try {
    const parsed = JSON.parse(tail)
    return typeof parsed === 'object' && parsed !== null ? (parsed as Record<string, unknown>) : null
  } catch {
    return null
  }
}

const asTrimmed = (v: unknown): string | undefined =>
  typeof v === 'string' && v.trim() ? v.trim() : undefined

const asStringList = (v: unknown): string[] | undefined => {
  if (!Array.isArray(v)) return undefined
  const list = v.filter((x): x is string => typeof x === 'string' && !!x.trim()).map((x) => x.trim())
  return list.length ? list : undefined
}

function framed(projectPath: string, onFrame: (frame: AgentFrame) => void): Pick<HelperQuery, 'onDelta' | 'onTool'> {
  return {
    onDelta: (delta) => onFrame({ delta }),
    onTool: (name, input) => {
      const tool = agentToolOf(name, input, projectPath)
      if (tool) onFrame({ tool })
    }
  }
}

export function parseAnalysis(reply: string): SmartRunAnalysis | null {
  const parsed = parseJsonTail(reply)
  if (!parsed) return null
  const out: SmartRunAnalysis = {}
  const name = asTrimmed(parsed.name)
  if (name) out.name = name
  const steps = asStringList(parsed.steps) ?? (asTrimmed(parsed.start) ? [asTrimmed(parsed.start)!] : undefined)
  if (steps) out.steps = steps
  if (isRunType(parsed.type)) out.type = parsed.type
  const stop = asTrimmed(parsed.stop)
  if (stop != null) out.stop = stop
  const consequence = asTrimmed(parsed.consequence)
  if (consequence != null) out.consequence = consequence
  if (typeof parsed.risk === 'boolean') out.risk = parsed.risk
  const gates = gatesOf(parsed.gates)
  if (gates.length) out.gates = gates
  const candidates = asStringList(parsed.candidates)
  if (candidates) out.candidates = candidates
  return out.steps || out.candidates ? out : null
}

const platformNote = (platform: NodeJS.Platform): string =>
  P.render(platform === 'win32' ? 'platform-windows' : 'platform-posix')

export function buildAnalyzePrompt(
  brief: { name: string; description: string },
  grounding: PromptGrounding
): string {
  const want = [
    brief.name ? P.render('want-name', { name: brief.name }) : '',
    brief.description
      ? P.render('want-description', { description: brief.description })
      : P.render('want-none')
  ]
    .filter(Boolean)
    .join('\n')
  return P.render('analyze', {
    want,
    facts: grounding.facts,
    scopeNote: P.render('inspect-scope-note'),
    platformNote: platformNote(grounding.platform),
    schema: P.render('contract-schema')
  })
}

export async function analyzeSmartRun(
  projectPath: string,
  model: ModelId,
  brief: { name: string; description: string },
  onFrame: (frame: AgentFrame) => void,
  signal?: AbortSignal
): Promise<SmartRunAnalysis | null> {
  const fingerprint = collectFingerprint(projectPath)
  const facts = factsBlockOf(fingerprintBlock(fingerprint))
  const reply = await runHelperQuery({
    prompt: buildAnalyzePrompt(brief, { facts, platform: process.platform }),
    model,
    projectPath,
    timeoutMs: 120_000,
    maxTurns: INSPECT_MAX_TURNS,
    signal,
    ...framed(projectPath, onFrame),
    what: 'analyze'
  })
  if (signal?.aborted) return null
  const parsed = reply === null ? null : parseAnalysis(reply.text)
  if (parsed) return parsed
  const candidates = fingerprintCandidates(fingerprint)
  if (!candidates.length) return null
  onFrame({
    delta: "\n\nAnalysis could not settle a contract — these candidates come straight from the project's manifests."
  })
  return { candidates }
}

export function buildSteerPrompt(
  contract: SmartRunContract,
  text: string,
  live: boolean,
  grounding: PromptGrounding
): string {
  const contractJson = JSON.stringify(
    {
      name: contract.name,
      description: contract.description,
      type: contract.type,
      steps: contract.steps,
      stop: contract.stop,
      consequence: contract.consequence
    },
    null,
    2
  )
  return P.render('steer', {
    contractJson,
    facts: grounding.facts,
    liveNote: P.render(live ? 'live-note-live' : 'live-note-idle'),
    text,
    scopeNote: P.render('inspect-scope-note'),
    platformNote: platformNote(grounding.platform),
    schema: P.render('contract-schema')
  })
}

export async function steerSmartRun(
  projectPath: string,
  model: ModelId,
  contract: SmartRunContract,
  text: string,
  { live, hooks }: { live: boolean; hooks: SmartRunAgentHooks },
  onFrame: (frame: AgentFrame) => void
): Promise<SmartRunAnalysis | null> {
  const facts = factsBlockOf(fingerprintBlock(collectFingerprint(projectPath)))
  const reply = await runHelperQuery({
    prompt: buildSteerPrompt(contract, text, live, { facts, platform: process.platform }),
    model,
    projectPath,
    timeoutMs: 120_000,
    maxTurns: INSPECT_MAX_TURNS,
    ...framed(projectPath, onFrame),
    runTools: runToolsServer(hooks),
    what: 'steer'
  })
  if (reply === null) return null
  return parseAnalysis(reply.text) ?? {}
}

export function buildProposePrompt(prompt: string, outputTail: string): string {
  return P.render('propose-answers', { prompt, outputTail })
}

const PROPOSE_SCHEMA: Record<string, unknown> = {
  type: 'object',
  properties: {
    intro: { type: 'string', description: 'A one-line lead-in for the blocked prompt (optional).' },
    options: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          key: { type: 'string', description: 'The literal answer sent to stdin.' },
          label: { type: 'string', description: 'Short human label for the choice.' },
          detail: { type: 'string', description: 'One-line consequence of the choice.' }
        },
        required: ['key'],
        additionalProperties: false
      }
    }
  },
  required: ['options'],
  additionalProperties: false
}

export async function proposeStdinAnswers(
  model: ModelId,
  prompt: string,
  outputTail: string
): Promise<SmartRunAssist | null> {
  const ask = buildProposePrompt(prompt, outputTail)
  const reply = await runHelperQuery({
    prompt: ask,
    model,
    timeoutMs: 30_000,
    outputFormat: { type: 'json_schema', schema: PROPOSE_SCHEMA },
    what: 'propose-answers'
  })
  if (reply === null) return null
  const structured = typeof reply.structured === 'object' && reply.structured !== null ? (reply.structured as Record<string, unknown>) : null
  const parsed = (structured && Array.isArray(structured.options) ? structured : null) ?? parseJsonTail(reply.text)
  if (!parsed || !Array.isArray(parsed.options)) return null
  const options: SmartRunAnswerOption[] = []
  for (const raw of parsed.options) {
    if (typeof raw !== 'object' || raw === null) continue
    const o = raw as Record<string, unknown>
    const key = typeof o.key === 'string' ? o.key : undefined
    if (key === undefined) continue
    options.push({
      key,
      label: asTrimmed(o.label) ?? key,
      detail: asTrimmed(o.detail) ?? ''
    })
  }
  if (!options.length) return null
  const intro = asTrimmed(parsed.intro)
  return { ...(intro ? { intro } : {}), options }
}

export function buildDiagnosePrompt(
  contract: SmartRunContract,
  exitCode: number | null,
  outputTail: string
): string {
  return P.render('diagnose', {
    stepsJson: JSON.stringify(contract.steps),
    name: contract.name,
    exitCode: String(exitCode ?? 'unknown'),
    outputTail
  })
}

export async function diagnoseSmartRunFailure(
  model: ModelId,
  contract: SmartRunContract,
  exitCode: number | null,
  outputTail: string,
  onDelta: (text: string) => void
): Promise<string | null> {
  const prompt = buildDiagnosePrompt(contract, exitCode, outputTail)
  const reply = await runHelperQuery({ prompt, model, timeoutMs: 45_000, onDelta, what: 'diagnose' })
  return reply === null ? null : reply.text.trim() || null
}
