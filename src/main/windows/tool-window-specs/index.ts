// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ToolWindowTool } from '@shared/protocol'
import type { ToolWindowSpec } from './spec'
import { browserWindowSpec } from './browser'
import { tasksWindowSpec } from './tasks'
import { terminalWindowSpec } from './terminal'

export type { ToolWindowSpec } from './spec'
export { SHARED_TOOL_WINDOW_COMMANDS, TOOL_WINDOW_PAGE } from './spec'

export const TOOL_WINDOW_SPECS: Partial<Record<ToolWindowTool, ToolWindowSpec>> = {
  terminal: terminalWindowSpec,
  browser: browserWindowSpec,
  tasks: tasksWindowSpec
}
