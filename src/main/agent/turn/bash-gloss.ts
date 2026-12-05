// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
const NPM_FAMILY = new Set(['npm', 'pnpm', 'yarn', 'npx', 'bun'])
const GLOSSABLE = new Set([
  ...NPM_FAMILY,
  'git',
  'node', 'deno', 'python', 'python3', 'pytest', 'ruby', 'rails', 'go', 'cargo', 'make',
  'docker', 'pip', 'pip3', 'jest', 'vitest', 'tsc', 'tsx', 'ts-node', 'eslint', 'prettier'
])

export function distillBashGloss(command: string): string | undefined {
  const raw = command.trim()
  if (/&&|;|\||\$\(|`/.test(raw)) return undefined
  const tokens = raw.split(/\s+/)
  let i = 0
  while (i < tokens.length && /^[A-Za-z_][A-Za-z0-9_]*=/.test(tokens[i] ?? '')) i++
  const lead = tokens[i]
  if (!lead || !GLOSSABLE.has(lead)) return undefined
  const args = tokens.slice(i + 1).filter((t) => !t.startsWith('-'))
  const core = [lead]
  if (NPM_FAMILY.has(lead) && args[0]) {
    core.push(args[0])
    if (args[0] === 'run' && args[1]) core.push(args[1])
  } else if (lead === 'git' && args[0]) {
    core.push(args[0])
  }
  const gloss = core.join(' ')
  return gloss === raw ? undefined : gloss
}
