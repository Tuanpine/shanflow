// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useState } from 'react'
import type { ToolScope, ToolWindowTool } from '@shared/protocol'
import { startToolPush } from './toolPush'
import { TerminalWindowApp } from './terminal/TerminalWindowApp'
import { BrowserWindowApp } from './browser/BrowserWindowApp'
import { TasksWindowApp } from './tasks/TasksWindowApp'

export type HostedTool = Extract<ToolWindowTool, 'terminal' | 'browser' | 'tasks'>

export const HOSTED_TOOLS: readonly HostedTool[] = ['terminal', 'browser', 'tasks']

export function ToolWindowRoot({ tool }: { tool: HostedTool }): React.JSX.Element {
  const [scope, setScope] = useState<ToolScope | null>(null)
  useEffect(() => startToolPush(setScope), [])
  if (tool === 'terminal') return <TerminalWindowApp scope={scope} />
  if (tool === 'browser') return <BrowserWindowApp scope={scope} />
  return <TasksWindowApp scope={scope} />
}
