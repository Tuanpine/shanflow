// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { z, ZodRawShape } from 'zod'
import type { AppToolImage } from '../../ports'
import type { ComputerUse } from '../computer-use'
import type { ComputerToolName } from './descriptions'

export type ToolInput<S extends ZodRawShape> = z.infer<z.ZodObject<S>>

export interface ComputerCall {
  sessionId: string
  signal: AbortSignal
  use: ComputerUse
}

export interface ToolOutput {
  text: string
  image?: AppToolImage
}

export interface ComputerToolSpec<S extends ZodRawShape = ZodRawShape> {
  name: ComputerToolName
  description: string
  shape: S
  annotations: { title: string; readOnlyHint?: boolean; openWorldHint: false }
  screen: boolean
  run(call: ComputerCall, input: ToolInput<S>): Promise<ToolOutput>
}

export function computerTool<S extends ZodRawShape>(spec: ComputerToolSpec<S>): ComputerToolSpec<S> {
  return spec
}
