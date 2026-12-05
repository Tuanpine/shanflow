// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export interface BashRuleSet {
  allow: readonly string[]
  deny: readonly string[]
  ask: readonly string[]
}

export interface BashVerdict {
  verdict: 'allow' | 'deny' | 'ask'
  rule: string
}

const SEPARATORS = /&&|\|\||[;|&`()\n]|\$\(/
const ENV_PREFIX = /^(?:[A-Za-z_][A-Za-z0-9_]*=\S*\s+)+/
const PLAIN = /^[A-Za-z0-9 \t_./:@%+,='"-]+$/

export function bashPattern(rule: string): string | undefined {
  const t = rule.trim()
  if (t === 'Bash') return '*'
  const inner = /^Bash\((.*)\)$/s.exec(t)?.[1]?.trim()
  if (inner === undefined) return undefined
  return inner === '' ? '*' : inner
}

const escape = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

export function ruleRegex(pattern: string): RegExp {
  const prefix = /[: ]\*$/.test(pattern)
  const body = prefix ? pattern.slice(0, -2) : pattern
  const source = body.split('*').map(escape).join('.*')
  return new RegExp(`^${source}${prefix ? '(?:\\s.*)?' : ''}$`, 's')
}

function segments(command: string): string[] {
  const parts = command
    .split(SEPARATORS)
    .map((s) => s.trim())
    .filter(Boolean)
  return [...new Set([command.trim(), ...parts, ...parts.map((p) => p.replace(ENV_PREFIX, ''))])]
}

function firstMatch(rules: readonly string[], candidates: readonly string[]): string | undefined {
  for (const rule of rules) {
    const pattern = bashPattern(rule)
    if (pattern === undefined) continue
    const re = ruleRegex(pattern)
    if (candidates.some((c) => re.test(c))) return rule.trim()
  }
  return undefined
}

const specific = (rule: string): boolean => bashPattern(rule) !== '*'

export function bashVerdict(command: string, rules: BashRuleSet): BashVerdict | undefined {
  const parts = segments(command)
  const denied = firstMatch(rules.deny.filter(specific), parts)
  if (denied) return { verdict: 'deny', rule: denied }
  const asked = firstMatch(rules.ask.filter(specific), parts)
  if (asked) return { verdict: 'ask', rule: asked }
  const line = command.trim()
  if (!PLAIN.test(line)) return undefined
  const allowed = firstMatch(rules.allow.filter(specific), [line])
  return allowed ? { verdict: 'allow', rule: allowed } : undefined
}
