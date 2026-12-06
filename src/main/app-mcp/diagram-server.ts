// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { z } from 'zod'
import { DIAGRAM_APP_SERVER } from '../app-mcp-names'
import { CHECK_MERMAID_ANNOTATIONS, CHECK_MERMAID_CODE, CHECK_MERMAID_DESCRIPTION, checkMermaidText } from '../diagram-text'
import type { AppToolServer, DiagramValidator } from '../ports'

export function diagramToolServer(validator: DiagramValidator): AppToolServer {
  return {
    name: DIAGRAM_APP_SERVER,
    tools: [
      {
        name: 'check_mermaid',
        description: CHECK_MERMAID_DESCRIPTION,
        shape: { code: z.string().describe(CHECK_MERMAID_CODE) },
        annotations: CHECK_MERMAID_ANNOTATIONS,
        alwaysLoad: true
      }
    ],
    call: (_origin, _tool, args) => checkMermaidText((code) => validator.check(code), typeof args.code === 'string' ? args.code : '')
  }
}
