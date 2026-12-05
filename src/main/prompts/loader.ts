// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export interface PromptSpec {
  version: number
  description?: string
  variables: string[]
  template: string
}

export interface PromptSet {
  spec(id: string): PromptSpec
  render(id: string, vars?: Record<string, string>): string
}

const PLACEHOLDER = /\{\{\s*([A-Za-z_][A-Za-z0-9_]*)\s*\}\}/g

function placeholdersOf(template: string): Set<string> {
  const names = new Set<string>()
  for (const m of template.matchAll(PLACEHOLDER)) {
    const name = m[1]
    if (name !== undefined) names.add(name)
  }
  return names
}

function sameSet(a: Iterable<string>, b: Set<string>): boolean {
  const as = a instanceof Set ? a : new Set(a)
  if (as.size !== b.size) return false
  for (const x of as) if (!b.has(x)) return false
  return true
}

function fail(fileId: string, id: string, why: string): never {
  throw new Error(`prompt ${fileId}:${id} — ${why}`)
}

function parseSpec(fileId: string, id: string, value: unknown): PromptSpec {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(fileId, id, 'not an object')
  const v = value as Record<string, unknown>
  if (typeof v.version !== 'number') fail(fileId, id, 'version must be a number')
  if (typeof v.template !== 'string') fail(fileId, id, 'template must be a string')
  if (v.description !== undefined && typeof v.description !== 'string') {
    fail(fileId, id, 'description must be a string')
  }
  if (!Array.isArray(v.variables) || v.variables.some((x) => typeof x !== 'string')) {
    fail(fileId, id, 'variables must be a string[]')
  }
  const variables = v.variables as string[]
  if (!sameSet(variables, placeholdersOf(v.template))) {
    fail(fileId, id, `variables ${JSON.stringify(variables.slice().sort())} must equal the template's {{placeholders}}`)
  }
  return {
    version: v.version,
    variables,
    template: v.template,
    ...(v.description !== undefined ? { description: v.description } : {})
  }
}

export function definePromptFile(raw: unknown, fileId: string): PromptSet {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error(`prompt file ${fileId} — expected a map of id → spec`)
  }
  const out: Record<string, PromptSpec> = {}
  for (const [id, value] of Object.entries(raw as Record<string, unknown>)) {
    out[id] = parseSpec(fileId, id, value)
  }
  const spec = (id: string): PromptSpec => {
    const s = out[id]
    if (!s) throw new Error(`prompt ${fileId}:${id} — no such prompt`)
    return s
  }
  return { spec, render: (id, vars) => renderPrompt(spec(id), vars) }
}

export function renderPrompt(spec: PromptSpec, vars: Record<string, string> = {}): string {
  const provided = Object.keys(vars)
  if (!sameSet(provided, new Set(spec.variables))) {
    const want = spec.variables.slice().sort()
    const got = provided.slice().sort()
    throw new Error(`renderPrompt — variables ${JSON.stringify(got)} must equal declared ${JSON.stringify(want)}`)
  }
  return spec.template.replace(PLACEHOLDER, (_all, name: string) => vars[name] ?? '')
}
