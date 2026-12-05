// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { z, ZodRawShape } from 'zod'
import type { PermissionMode } from '@shared/protocol'
import type { BashRules, TerminalsPort } from '../../ports'
import type { TerminalToolName } from './descriptions'
import type { TerminalGate } from './gate'

export type ToolInput<S extends ZodRawShape> = z.infer<z.ZodObject<S>>

export interface TerminalAsk {
  tool: TerminalToolName
  summary: string
  detail: string
  reason?: string
  input: Record<string, unknown>
}

export type TerminalAnswer = 'once' | 'deny'

export interface TerminalToolDeps {
  modeOf(sessionId: string): PermissionMode | undefined
  projectOf(sessionId: string): string | undefined
  rootOf(sessionId: string): string | undefined
  askTerminal(sessionId: string, ask: TerminalAsk, signal: AbortSignal): Promise<TerminalAnswer>
  rules?: BashRules | undefined
}

export interface TerminalCall {
  sessionId: string
  signal: AbortSignal
  mode: PermissionMode | undefined
  port: TerminalsPort
  gate: TerminalGate
  deps: TerminalToolDeps
}

export interface TerminalToolSpec<S extends ZodRawShape = ZodRawShape> {
  name: TerminalToolName
  description: string
  shape: S
  annotations: { title: string; readOnlyHint?: boolean; openWorldHint: false }
  run(call: TerminalCall, input: ToolInput<S>): Promise<string>
}

export function terminalTool<S extends ZodRawShape>(spec: TerminalToolSpec<S>): TerminalToolSpec<S> {
  return spec
}
