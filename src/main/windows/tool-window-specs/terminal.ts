// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { SHARED_TOOL_WINDOW_COMMANDS, TOOL_WINDOW_PAGE, type ToolWindowSpec } from './spec'

export const terminalWindowSpec: ToolWindowSpec = {
  tool: 'terminal',
  scopeKind: 'project',
  page: TOOL_WINDOW_PAGE,
  width: 900,
  height: 600,
  commands: [
    ...SHARED_TOOL_WINDOW_COMMANDS,
    'openTerminal',
    'closeTerminal',
    'renameTerminal',
    'attachTerminal',
    'runSmartRun',
    'stopSmartRun',
    'restartSmartRun'
  ],
  acceptsPtyInput: true
}
