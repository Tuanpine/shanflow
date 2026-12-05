// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { SHARED_TOOL_WINDOW_COMMANDS, TOOL_WINDOW_PAGE, type ToolWindowSpec } from './spec'

export const tasksWindowSpec: ToolWindowSpec = {
  tool: 'tasks',
  scopeKind: 'session',
  page: TOOL_WINDOW_PAGE,
  width: 900,
  height: 640,
  commands: [
    ...SHARED_TOOL_WINDOW_COMMANDS,
    'getHistory',
    'getSubAgentRuns',
    'getSubAgentMeta',
    'getSubAgentEffort',
    'getWorkflowAgentHistory',
    'getSupportedModels',
    'listSessions',
    'stopTask',
    'getTaskOutput',
    'openFileViewer',
    'openInBrowser',
    'readImageFile'
  ],
  acceptsPtyInput: false
}
