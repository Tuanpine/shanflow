// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ElicitationField, ElicitationValue } from './protocol'

type Json = Record<string, unknown>
type Option = { value: string; label: string }

const FORMATS = ['email', 'uri', 'date', 'date-time'] as const

const isObj = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v)
const str = (v: unknown): string | undefined => (typeof v === 'string' ? v : undefined)
const num = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? v : undefined)
const opt = <K extends string, V>(key: K, value: V | undefined): { [P in K]?: V } =>
  (value === undefined ? {} : { [key]: value }) as { [P in K]?: V }

function options(s: Json): Option[] | undefined {
  const titled = Array.isArray(s.oneOf) ? s.oneOf : Array.isArray(s.anyOf) ? s.anyOf : undefined
  if (titled) {
    const out = titled.map((o) => (isObj(o) && typeof o.const === 'string' ? { value: o.const, label: str(o.title) ?? o.const } : null))
    return out.every((o): o is Option => o !== null) ? out : undefined
  }
  if (!Array.isArray(s.enum) || !s.enum.every((v) => typeof v === 'string')) return undefined
  const names: unknown[] = Array.isArray(s.enumNames) ? s.enumNames : []
  return (s.enum as string[]).map((value, i) => ({ value, label: str(names[i]) ?? value }))
}

function field(key: string, s: unknown, required: boolean): ElicitationField | null {
  if (!isObj(s)) return null
  const base = { key, label: str(s.title) ?? key, required, ...opt('description', str(s.description)) }
  if (s.type === 'string') {
    const choices = options(s)
    if (choices) return { ...base, kind: 'choice', options: choices, multiple: false, ...opt('default', str(s.default)) }
    const format = FORMATS.find((f) => f === s.format)
    return {
      ...base,
      kind: 'text',
      ...opt('format', format),
      ...opt('minLength', num(s.minLength)),
      ...opt('maxLength', num(s.maxLength)),
      ...opt('default', str(s.default))
    }
  }
  if (s.type === 'number' || s.type === 'integer') {
    return {
      ...base,
      kind: 'number',
      integer: s.type === 'integer',
      ...opt('minimum', num(s.minimum)),
      ...opt('maximum', num(s.maximum)),
      ...opt('default', num(s.default))
    }
  }
  if (s.type === 'boolean') return { ...base, kind: 'boolean', ...opt('default', typeof s.default === 'boolean' ? s.default : undefined) }
  const choices = s.type === 'array' && isObj(s.items) ? options(s.items) : undefined
  if (!choices) return null
  const preset = Array.isArray(s.default) && s.default.every((v) => typeof v === 'string') ? (s.default as string[]) : undefined
  return { ...base, kind: 'choice', options: choices, multiple: true, ...opt('default', preset) }
}

export function formFields(schema: unknown): ElicitationField[] | null {
  if (schema === undefined) return []
  if (!isObj(schema)) return null
  if (schema.properties === undefined) return []
  if (!isObj(schema.properties)) return null
  const required = new Set(Array.isArray(schema.required) ? schema.required : [])
  const fields = Object.entries(schema.properties).map(([key, s]) => field(key, s, required.has(key)))
  return fields.every((f): f is ElicitationField => f !== null) ? fields : null
}

type Kind<K extends ElicitationField['kind']> = Extract<ElicitationField, { kind: K }>
type Format = NonNullable<Kind<'text'>['format']>

export type FieldProblem = 'format' | 'short' | 'long' | 'range' | 'whole' | 'invalid'

const within = (n: number, min: number | undefined, max: number | undefined): boolean =>
  (min === undefined || n >= min) && (max === undefined || n <= max)

function parsesAsUrl(v: string): boolean {
  try {
    return !!new URL(v)
  } catch {
    return false
  }
}

const FORMAT_OK: Record<Format, (v: string) => boolean> = {
  email: (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v),
  uri: parsesAsUrl,
  date: (v) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)),
  'date-time': (v) => !Number.isNaN(Date.parse(v))
}

function textProblem(f: Kind<'text'>, v: ElicitationValue): FieldProblem | null {
  if (typeof v !== 'string') return 'invalid'
  if (f.format && !FORMAT_OK[f.format](v)) return 'format'
  if (f.minLength !== undefined && v.length < f.minLength) return 'short'
  return f.maxLength !== undefined && v.length > f.maxLength ? 'long' : null
}

function numberProblem(f: Kind<'number'>, v: ElicitationValue): FieldProblem | null {
  if (typeof v !== 'number' || !Number.isFinite(v)) return 'invalid'
  if (f.integer && !Number.isInteger(v)) return 'whole'
  return within(v, f.minimum, f.maximum) ? null : 'range'
}

function chosen(f: Kind<'choice'>, v: ElicitationValue): boolean {
  const offered = (x: unknown): boolean => f.options.some((o) => o.value === x)
  return f.multiple ? Array.isArray(v) && v.every(offered) : offered(v)
}

export const isBlank = (v: ElicitationValue | undefined): boolean =>
  v === undefined || v === '' || (Array.isArray(v) && v.length === 0)

export function fieldProblem(f: ElicitationField, v: ElicitationValue): FieldProblem | null {
  switch (f.kind) {
    case 'text':
      return textProblem(f, v)
    case 'number':
      return numberProblem(f, v)
    case 'boolean':
      return typeof v === 'boolean' ? null : 'invalid'
    case 'choice':
      return chosen(f, v) ? null : 'invalid'
  }
}

export function formContent(
  fields: ElicitationField[],
  values: Record<string, ElicitationValue | undefined> | undefined
): Record<string, ElicitationValue> | null {
  const out: Record<string, ElicitationValue> = {}
  for (const f of fields) {
    const v = values?.[f.key]
    if (v === undefined || isBlank(v)) {
      if (f.required) return null
      continue
    }
    if (fieldProblem(f, v)) return null
    out[f.key] = v
  }
  return out
}
