// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export interface WorkflowMeta {
  name?: string
  description?: string
  phases: string[]
  declared: boolean
}

const SCRIPT_CAP = 32000
const TRUNCATION_MARKER = '\n… (script truncated)'

function metaBlock(script: string): string | undefined {
  const open = script.search(/export\s+const\s+meta\s*=\s*\{/)
  if (open < 0) return undefined
  const braceStart = script.indexOf('{', open)
  if (braceStart < 0) return undefined
  let depth = 0
  for (let i = braceStart; i < script.length; i++) {
    const ch = script[i]
    if (ch === '{') depth++
    else if (ch === '}' && --depth === 0) return script.slice(braceStart, i + 1)
  }
  return undefined
}

function firstString(block: string, key: string): string | undefined {
  const m = block.match(new RegExp(`${key}\\s*:\\s*(['"\`])((?:\\\\.|(?!\\1).)*)\\1`))
  return m ? m[2] : undefined
}

function phaseTitles(block: string): string[] {
  const out: string[] = []
  const re = /title\s*:\s*(['"`])((?:\\.|(?!\1).)*)\1/g
  for (const m of block.matchAll(re)) if (m[2]) out.push(m[2])
  return out
}

export function parseWorkflowMeta(script: string): WorkflowMeta {
  const block = metaBlock(script)
  if (block === undefined) return { phases: [], declared: false }
  const name = firstString(block, 'name')
  const description = firstString(block, 'description')
  return {
    ...(name !== undefined ? { name } : {}),
    ...(description !== undefined ? { description } : {}),
    phases: phaseTitles(block),
    declared: true
  }
}

export function capScript(script: string): string {
  return script.length > SCRIPT_CAP ? script.slice(0, SCRIPT_CAP) + TRUNCATION_MARKER : script
}
