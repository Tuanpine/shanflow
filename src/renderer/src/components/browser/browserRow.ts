// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { BROWSER_TOOL_PREFIX, CHROME_TOOL_PREFIX } from '@shared/tool-kind'

export function isBrowserTool(tool: string | undefined): boolean {
  return !!tool?.startsWith(BROWSER_TOOL_PREFIX)
}

export function isChromeTool(tool: string | undefined): boolean {
  return !!tool?.startsWith(CHROME_TOOL_PREFIX)
}
