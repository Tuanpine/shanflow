// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { createSdkMcpServer, tool, type McpSdkServerConfigWithInstance } from '@anthropic-ai/claude-agent-sdk'
import { z } from 'zod'
import { extractMermaidBlocks } from '../diagram'
import type { DiagramCheck } from '../ports'
import { DIAGRAM_SERVER } from '../app-mcp-names'

export type CheckDiagram = (code: string) => Promise<DiagramCheck>

export const CHECK_MERMAID_TOOL = `mcp__${DIAGRAM_SERVER}__check_mermaid`

const PITFALLS =
  'Common causes: a label containing ( ) [ ] { } : ; # or quotes that is not wrapped in double quotes, "end" used as a node id, or a missing or misspelled diagram type on the first line.'

export async function checkSafely(check: CheckDiagram, code: string): Promise<DiagramCheck> {
  try {
    return await check(code)
  } catch (e) {
    return { status: 'unchecked', reason: e instanceof Error ? e.message : String(e) }
  }
}

export function checkResultText(result: DiagramCheck): string {
  switch (result.status) {
    case 'valid':
      return `Valid ${result.diagramType} diagram.`
    case 'invalid': {
      const at = result.line !== undefined ? ` at line ${result.line}` : ''
      return `Invalid diagram${at}: ${result.message}\n${PITFALLS}`
    }
    case 'unchecked':
      return `The diagram couldn't be checked (${result.reason}). Proceed with it as written.`
  }
}

export function createDiagramServer(check: CheckDiagram): McpSdkServerConfigWithInstance {
  return createSdkMcpServer({
    name: DIAGRAM_SERVER,
    version: '1.0.0',
    tools: [
      tool(
        'check_mermaid',
        'Check that mermaid diagram code parses before you put it in a reply. Returns the diagram type when it is valid, or the parse error and its line.',
        { code: z.string().describe('The diagram source, without the ```mermaid fence') },
        async (args) => {
          const code = extractMermaidBlocks(args.code)[0] ?? args.code
          return { content: [{ type: 'text', text: checkResultText(await checkSafely(check, code)) }] }
        },
        {
          alwaysLoad: true,
          annotations: { title: 'Check mermaid diagram', readOnlyHint: true, openWorldHint: false }
        }
      )
    ]
  })
}
