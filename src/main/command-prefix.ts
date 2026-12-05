// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
const LAUNCHERS = new Set([
  'sh', 'bash', 'zsh', 'fish', 'dash', 'ksh', 'node', 'deno', 'bun', 'ruby', 'perl', 'php', 'lua', 'osascript', 'env',
  'sudo', 'doas', 'su', 'xargs', 'exec', 'eval', 'command', 'nohup', 'time', 'timeout', 'nice', 'npx', 'pnpx', 'bunx',
  'uvx', 'pipx', 'cmd', 'powershell', 'pwsh', 'py'
])
const INLINE_SCRIPT_FLAGS = new Set(['-c', '-lc', '-e'])
const WINDOWS_INLINE_SCRIPT_FLAGS = new Set(['/c', '/k', '-command', '-encodedcommand', '-ec'])

const isLauncher = (token: string): boolean => {
  const name = (token.split(/[\\/]/).pop() ?? '').toLowerCase().replace(/\.(exe|cmd|bat)$/, '')
  return LAUNCHERS.has(name) || name.startsWith('python')
}

const isInlineScriptFlag = (token: string): boolean =>
  INLINE_SCRIPT_FLAGS.has(token) || WINDOWS_INLINE_SCRIPT_FLAGS.has(token.toLowerCase())

export function isBroadPrefix(prefix: string[]): boolean {
  const first = prefix[0]
  if (first === undefined) return true
  if (isLauncher(first) && prefix.length <= 2) return true
  return isInlineScriptFlag(prefix[prefix.length - 1] ?? '')
}

const COMPOUND = /[;&|<>`\n]|\$\(/
const PLAIN_WORD = /^[\w./@:+-]+$/

export function commandPrefix(command: string): string | undefined {
  const t = command.trim()
  if (COMPOUND.test(t)) return undefined
  const [prog = '', sub = ''] = t.split(/\s+/)
  if (!PLAIN_WORD.test(prog) || prog.includes('=') || !PLAIN_WORD.test(sub) || sub.startsWith('-')) return undefined
  return isBroadPrefix([prog, sub]) ? undefined : `${prog} ${sub}`
}
