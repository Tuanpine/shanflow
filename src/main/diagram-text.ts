// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { extractMermaidBlocks } from './diagram'
import type { DiagramCheck } from './ports'

export type CheckDiagram = (code: string) => Promise<DiagramCheck>

export const CHECK_MERMAID_DESCRIPTION =
  'Check that mermaid diagram code parses before you put it in a reply. Returns the diagram type when it is valid, or the parse error and its line.'
export const CHECK_MERMAID_CODE = 'The diagram source, without the ```mermaid fence'
export const CHECK_MERMAID_ANNOTATIONS = { title: 'Check mermaid diagram', readOnlyHint: true, openWorldHint: false }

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

export async function checkMermaidText(check: CheckDiagram, raw: string): Promise<string> {
  return checkResultText(await checkSafely(check, extractMermaidBlocks(raw)[0] ?? raw))
}
