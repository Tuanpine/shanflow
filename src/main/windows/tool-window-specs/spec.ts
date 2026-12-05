// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { CommandName, ToolScope, ToolWindowTool } from '@shared/protocol'

export interface ToolWindowSpec {
  tool: ToolWindowTool
  scopeKind: ToolScope['kind']
  page: string
  width: number
  height: number
  commands: readonly CommandName[]
  acceptsPtyInput: boolean
}

export const TOOL_WINDOW_PAGE = 'tool-window.html'

export const SHARED_TOOL_WINDOW_COMMANDS: readonly CommandName[] = [
  'toolWindowReady',
  'placeTool',
  'pressToolWindow',
  'toMainWindow',
  'getSettings'
]
