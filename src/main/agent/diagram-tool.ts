// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { createSdkMcpServer, tool, type McpSdkServerConfigWithInstance } from '@anthropic-ai/claude-agent-sdk'
import { z } from 'zod'
import { DIAGRAM_SERVER } from '../app-mcp-names'
import { CHECK_MERMAID_ANNOTATIONS, CHECK_MERMAID_CODE, CHECK_MERMAID_DESCRIPTION, checkMermaidText, type CheckDiagram } from '../diagram-text'

export { checkResultText, checkSafely, type CheckDiagram } from '../diagram-text'

export const CHECK_MERMAID_TOOL = `mcp__${DIAGRAM_SERVER}__check_mermaid`

export function createDiagramServer(check: CheckDiagram): McpSdkServerConfigWithInstance {
  return createSdkMcpServer({
    name: DIAGRAM_SERVER,
    version: '1.0.0',
    tools: [
      tool(
        'check_mermaid',
        CHECK_MERMAID_DESCRIPTION,
        { code: z.string().describe(CHECK_MERMAID_CODE) },
        async (args) => ({ content: [{ type: 'text', text: await checkMermaidText(check, args.code) }] }),
        { alwaysLoad: true, annotations: CHECK_MERMAID_ANNOTATIONS }
      )
    ]
  })
}
