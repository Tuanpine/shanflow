// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { COMPUTER_TOOL_PREFIX } from '@shared/tool-kind'

export function isComputerTool(tool: string | undefined): boolean {
  return !!tool?.startsWith(COMPUTER_TOOL_PREFIX)
}

export const COMPUTER_GLYPH = (
  <>
    <rect x="1.5" y="2.5" width="13" height="8.5" rx="1.5" />
    <path d="M8 11v2.5M5 13.5h6" />
  </>
)
