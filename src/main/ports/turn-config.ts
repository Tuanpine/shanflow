// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentEngine, McpServerConfig, ModelId, NetworkMode, PermissionMode, ThinkingMode } from '@shared/protocol'

export interface TurnConfig {
  engine: AgentEngine
  model: ModelId
  permissionMode: PermissionMode
  thinking: ThinkingMode
  network?: NetworkMode | undefined
  provider?: string
  disallowedMcpTools: string[]
  rejectedMcpjson?: string[] | undefined
  connectorsOff?: true | undefined
  chrome?: true | undefined
  nextStepsOff?: true | undefined
  userMcpServers?: Record<string, McpServerConfig>
  cwd: string
  enableWorkflows?: boolean | undefined
  enableFileCheckpointing?: boolean | undefined
  fallbackModel?: ModelId | undefined
  additionalDirectories?: string[]
  skills?: string[] | undefined
  outputStyle?: string | undefined
  fastMode?: boolean | undefined
  extraDirs?: string[] | undefined
  expectedMcpServers?: string[]
}
