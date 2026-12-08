// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export const TOOL_KINDS = ['read', 'edit', 'delete', 'move', 'search', 'execute', 'think', 'fetch', 'switch_mode', 'other'] as const
export type ToolKind = (typeof TOOL_KINDS)[number]

export type ToolStatus = 'pending' | 'in_progress' | 'completed' | 'failed'

export type CompactionStatus = 'in_progress' | 'completed' | 'failed' | 'cancelled' | (string & {})

export type StopReason = 'end_turn' | 'max_tokens' | 'max_turn_requests' | 'refusal' | 'cancelled'

export type ContentBlock =
  | { type: 'text'; text: string }
  | { type: 'image'; data: string; mimeType: string; uri?: string }
  | { type: 'resource_link'; uri: string; name: string; mimeType?: string }

export type ToolContent =
  | { type: 'content'; content: ContentBlock }
  | { type: 'diff'; path: string; oldText?: string | null; newText: string }
  | { type: 'terminal'; terminalId: string }

export interface ToolLocation {
  path: string
  line?: number
}

export interface PlanEntry {
  content: string
  priority: 'high' | 'medium' | 'low'
  status: 'pending' | 'in_progress' | 'completed'
}

export interface ToolCallFields {
  title?: string
  kind?: ToolKind
  status?: ToolStatus
  content?: ToolContent[]
  locations?: ToolLocation[]
  rawInput?: unknown
  rawOutput?: unknown
}

export interface AvailableCommand {
  name: string
  description: string
  input?: { hint: string } | null
}

export interface SessionMode {
  id: string
  name: string
  description?: string | null
}

export interface ConfigOptionValue {
  value: string
  name: string
  description?: string | null
}

export interface SessionConfigOption {
  id: string
  name: string
  category?: string | null
  type: 'select'
  currentValue: string
  options: ConfigOptionValue[]
}

export interface Usage {
  inputTokens?: number
  outputTokens?: number
  totalTokens?: number
  thoughtTokens?: number
  cachedReadTokens?: number
}

type MessageChunk = { content: ContentBlock; messageId?: string | null }

export type SessionUpdate =
  | ({ sessionUpdate: 'user_message_chunk' } & MessageChunk)
  | ({ sessionUpdate: 'agent_message_chunk' } & MessageChunk)
  | ({ sessionUpdate: 'agent_thought_chunk' } & MessageChunk)
  | ({ sessionUpdate: 'tool_call'; toolCallId: string } & ToolCallFields)
  | ({ sessionUpdate: 'tool_call_update'; toolCallId: string } & ToolCallFields)
  | { sessionUpdate: 'plan'; entries: PlanEntry[] }
  | { sessionUpdate: 'available_commands_update'; availableCommands: AvailableCommand[] }
  | { sessionUpdate: 'current_mode_update'; currentModeId: string }
  | { sessionUpdate: 'config_option_update'; configOptions: SessionConfigOption[] }
  | { sessionUpdate: 'usage_update'; used: number; size: number }
  | { sessionUpdate: 'compaction_update'; compactionId: string; status: CompactionStatus; summary?: ContentBlock[] | null; error?: string | null }
  | { sessionUpdate: 'compaction_summary_chunk'; compactionId: string; content: ContentBlock }
  | { sessionUpdate: 'session_info_update'; title?: string | null; updatedAt?: string | null }

export interface PromptCapabilities {
  image?: boolean
  audio?: boolean
  embeddedContext?: boolean
}

export interface McpCapabilities {
  http?: boolean
  sse?: boolean
}

export interface SessionCapabilities {
  resume?: object | null
  close?: object | null
  list?: object | null
  additionalDirectories?: object | null
}

export interface AgentCapabilities {
  loadSession?: boolean
  promptCapabilities?: PromptCapabilities
  mcpCapabilities?: McpCapabilities
  sessionCapabilities?: SessionCapabilities
}

export interface AgentInfo {
  name: string
  title?: string | null
  version?: string
}

export interface AuthMethod {
  id: string
  name: string
  description?: string | null
}

export interface InitializeParams {
  protocolVersion: 1
  clientCapabilities: {
    session: { compaction: object; notices: object }
    elicitation: { form: object }
  }
  clientInfo: { name: string; version: string }
}

export interface InitializeResult {
  protocolVersion: number
  agentCapabilities?: AgentCapabilities
  agentInfo?: AgentInfo
  authMethods?: AuthMethod[]
}

export interface HttpHeader {
  name: string
  value: string
}

export interface EnvVariable {
  name: string
  value: string
}

export type McpServerWire =
  | { type: 'http'; name: string; url: string; headers: HttpHeader[] }
  | { name: string; command: string; args: string[]; env: EnvVariable[] }

export interface NewSessionParams {
  cwd: string
  mcpServers: McpServerWire[]
  additionalDirectories?: string[]
}

export interface ResumeSessionParams extends NewSessionParams {
  sessionId: string
}

export interface SessionState {
  sessionId: string
  modes?: { currentModeId: string; availableModes: SessionMode[] } | null
  configOptions?: SessionConfigOption[] | null
}

export interface PromptParams {
  sessionId: string
  prompt: ContentBlock[]
}

export interface PromptResult {
  stopReason: StopReason
  usage?: Usage | null
}

export type PermissionOptionKind = 'allow_once' | 'allow_always' | 'reject_once' | 'reject_always'

export interface PermissionOption {
  optionId: string
  name: string
  kind: PermissionOptionKind
}

export interface PermissionRequest {
  sessionId: string
  toolCall: { toolCallId: string } & ToolCallFields
  options: PermissionOption[]
}

export type PermissionOutcome = { outcome: 'cancelled' } | { outcome: 'selected'; optionId: string }

export interface ElicitationRequest {
  sessionId?: string
  message: string
  requestedSchema?: unknown
}

export type ElicitationResult = { action: 'accept'; content: Record<string, unknown> } | { action: 'decline' } | { action: 'cancel' }

export const ACP_ERROR = { authRequired: -32000, resourceNotFound: -32002, methodNotFound: -32601 } as const
