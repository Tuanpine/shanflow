// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { SDKUserMessage } from '@anthropic-ai/claude-agent-sdk'
import type { AgentSummary, PromptImage, SlashCommand } from '@shared/protocol'
import type { FrameContentBlock } from '../history/transcript-frame'
import { logger } from '../platform/logger'

const mlog = logger('agent/messages')

export function buildUserMessage(
  text: string,
  images: PromptImage[] | undefined,
  sessionId: string,
  uuid?: string
): SDKUserMessage {
  const content = [
    ...(text.trim() ? [{ type: 'text', text }] : []),
    ...(images ?? []).map((im) => ({
      type: 'image',
      source: { type: 'base64', media_type: im.mediaType, data: im.data }
    }))
  ]
  return {
    type: 'user' as const,
    session_id: sessionId,
    parent_tool_use_id: null,
    ...(uuid ? { uuid } : {}),
    message: { role: 'user' as const, content }
  } as unknown as SDKUserMessage
}

export function logImageTurn(images: PromptImage[]): void {
  mlog.debug(
    `image turn: ${images.map((im) => `${im.mediaType} ~${Math.round((im.data.length * 0.75) / 1024)}KB`).join(', ')}`
  )
}

export interface SdkStreamEvent {
  type?: string
  delta?: { type?: string; text?: string; thinking?: unknown; partial_json?: string }
  content_block?: { type?: string; id?: string; name?: string }
  index?: number
  message?: { id?: string; usage?: { output_tokens?: number } }
  usage?: { output_tokens?: number }
}

export type SdkMessage = {
  type: string
  subtype?: string
  session_id?: string
  event?: SdkStreamEvent
  message?: { content?: FrameContentBlock[] }
  commands?: SdkSlashCommand[]
  error?: string
}

export interface SdkSlashCommand {
  name?: string
  description?: string
  argumentHint?: string
  aliases?: string[]
}

export function mapSlashCommand(c: SdkSlashCommand): SlashCommand {
  return {
    name: c.name ?? '',
    description: c.description ?? '',
    argumentHint: c.argumentHint ?? '',
    ...(c.aliases?.length ? { aliases: c.aliases } : {})
  }
}

export function stampSlashKind(cmd: SlashCommand, skills: ReadonlySet<string>): SlashCommand {
  return { ...cmd, kind: skills.has(cmd.name) ? 'skill' : 'command' }
}

const HIDDEN_ENGINE_COMMANDS = new Set(['schedule', 'heapdump', 'design-consent', 'design-revoke', 'extra-usage', 'workflow-launch-exec', '__remote-workflow'])

export function engineSlashCommands(raw: SdkSlashCommand[], skills: ReadonlySet<string>): SlashCommand[] {
  return raw
    .filter((c) => !HIDDEN_ENGINE_COMMANDS.has(c.name ?? ''))
    .map(mapSlashCommand)
    .map((c) => stampSlashKind(c, skills))
}

export interface SdkAgentInfo {
  name?: string
  description?: string
  model?: string
}

export function mapAgentInfo(a: SdkAgentInfo): AgentSummary {
  return {
    name: a.name ?? '',
    description: a.description ?? '',
    ...(a.model ? { model: a.model } : {})
  }
}

export interface SdkResultFrame {
  subtype?: string
  is_error?: boolean
  api_error_status?: number | null
  result?: string
  errors?: unknown
  total_cost_usd?: number
  structured_output?: unknown
}

export function resultIndicatesFailure(msg: SdkMessage): boolean {
  const r = msg as SdkResultFrame
  return (
    r.is_error === true ||
    (typeof r.subtype === 'string' && r.subtype !== 'success') ||
    typeof r.api_error_status === 'number'
  )
}

export function resultIndicatesApiFailure(msg: SdkMessage): boolean {
  const r = msg as SdkResultFrame
  return typeof r.api_error_status === 'number' || (r.is_error === true && r.subtype === 'success')
}

export function resultErrorText(msg: SdkMessage): string | undefined {
  const r = msg as SdkResultFrame
  if (r.subtype === 'success' || r.subtype === undefined) {
    const direct = typeof r.result === 'string' ? r.result.trim() : ''
    if (direct) return direct
  }
  if (Array.isArray(r.errors)) {
    const joined = r.errors
      .filter((e): e is string => typeof e === 'string')
      .map((e) => e.trim())
      .filter(Boolean)
      .join('; ')
    if (joined) return joined
  }
  return undefined
}
