// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
const nonBlank = (v: unknown): string | undefined => (typeof v === 'string' && v.trim() ? v : undefined)

const CAP = 64
const BASH_GLUE = new Set(['cd', 'ls', 'pwd', 'echo', 'export', 'source', '.', 'set', 'nvm', 'true', 'clear'])
const PKG_MANAGERS = new Set(['npm', 'pnpm', 'yarn', 'bun'])
const RUNNERS = new Set(['npx', 'bunx', 'exec', 'time', 'env', 'sudo', 'nice'])
const BASH_SEQUENCE = /\s*(?:&&|\|\||;|\n)\s*/

type Cmd = { prog: string; args: string[] }

function baseName(token: string): string {
  const t = token.replace(/\/+$/, '')
  const cut = t.lastIndexOf('/')
  return cut >= 0 ? t.slice(cut + 1) || t : t
}

function words(segment: string): string[] {
  const out: string[] = []
  for (const m of segment.matchAll(/"([^"]*)"|'([^']*)'|(\S+)/g)) {
    const w = m[1] ?? m[2] ?? m[3] ?? ''
    if (m[3] === '|') break
    out.push(w)
  }
  return out
}

function parse(segment: string): Cmd {
  let [head = '', ...args] = words(segment)
  while (RUNNERS.has(baseName(head)) || /^\w+=/.test(head)) {
    ;[head = '', ...args] = args
    while (head.startsWith('-')) [head = '', ...args] = args
  }
  return { prog: baseName(head), args }
}

const operands = (args: string[]): string[] => args.filter((a) => a && !a.startsWith('-') && !/^\d*[<>]/.test(a))

function cap(title: string): string {
  const t = title.trim()
  return t.length > CAP ? `${t.slice(0, CAP - 1).trimEnd()}…` : t
}

function files(paths: string[]): string {
  const [first, ...rest] = paths
  if (!first) return ''
  return rest.length ? `${baseName(first)} +${rest.length}` : baseName(first)
}

const VALUED = new Set(['-e', '-f', '-A', '-B', '-C', '-m', '-g', '-t', '-T', '--glob', '--iglob', '--type', '--max-count', '--include', '--exclude'])

function searchTitle(args: string[]): string {
  const e = args.indexOf('-e')
  const pattern = e >= 0 ? args[e + 1] : undefined
  const rest = args.filter((a, i) => !a.startsWith('-') && !VALUED.has(args[i - 1] ?? '') && args[i - 1] !== '-e')
  const what = args.includes('--files') ? '' : (pattern ?? rest.shift() ?? '').split(/\\?\|/).filter(Boolean).join(', ')
  const glob = args.find((a, i) => /^(-g|--i?glob)$/.test(args[i - 1] ?? '') && !a.startsWith('!'))
  if (!what) return findOrList(glob, rest[0])
  const where = files(rest)
  return `Search for "${what}"${where ? ` in ${where}` : ''}`
}

function findOrList(name: string | undefined, path: string | undefined): string {
  const dir = path && path !== '.' ? ` in ${baseName(path)}` : ''
  return name ? `Find ${name}${dir}` : `List files${dir}`
}

function findTitle(args: string[]): string {
  const at = args.findIndex((a) => a === '-name' || a === '-iname' || a === '-path')
  return findOrList(at >= 0 ? args[at + 1] : undefined, args[0]?.startsWith('-') ? undefined : args[0])
}

function readTitle(prog: string, args: string[]): string {
  const range = prog === 'sed' ? /^(\d+),(\d+)p$/.exec(args.find((a) => /^\d+,\d+p$/.test(a)) ?? '') : null
  const file = files(operands(args).filter((a) => !/^\d+,\d+p$/.test(a) && !/^\d+$/.test(a)))
  if (range) return `Read lines ${range[1]}–${range[2]} of ${file}`
  return file ? `Read ${file}` : 'Read a file'
}

function redirectTarget(segment: string): string | undefined {
  const m = /(?:^|\s)>>?\s*("[^"]+"|'[^']+'|\S+)/.exec(segment)
  return m?.[1] ? baseName(m[1].replace(/^["']|["']$/g, '')) : undefined
}

const GIT: Record<string, (rest: string[]) => string> = {
  status: () => 'Check git status',
  log: () => 'Show git history',
  diff: () => 'Show the diff',
  show: () => 'Show a commit',
  add: () => 'Stage changes',
  commit: () => 'Commit changes',
  push: () => 'Push',
  pull: () => 'Pull',
  fetch: () => 'Fetch from remote',
  branch: () => 'List branches',
  stash: () => 'Stash changes',
  checkout: (r) => (operands(r)[0] ? `Switch to ${operands(r)[0]}` : 'Switch branch'),
  switch: (r) => (operands(r)[0] ? `Switch to ${operands(r)[0]}` : 'Switch branch'),
  mv: (r) => `Rename ${files(operands(r).slice(0, 1))}`,
  rm: (r) => `Remove ${files(operands(r))}`,
  restore: (r) => `Restore ${files(operands(r))}`
}

function gitTitle(args: string[]): string {
  let i = 0
  while (i < args.length && (args[i] ?? '').startsWith('-')) i += args[i] === '-c' || args[i] === '-C' ? 2 : 1
  const sub = args[i] ?? ''
  return GIT[sub]?.(args.slice(i + 1)) ?? (sub ? `Run git ${sub}` : 'Run git')
}

function scriptTitle(lang: string, args: string[]): string {
  const script = operands(args)[0]
  if (!script || args.includes('-c') || args.includes('-e')) return `Run a ${lang} script`
  return `Run ${baseName(script)}`
}

function pkgVerb({ prog, args }: Cmd): string {
  if (!PKG_MANAGERS.has(prog)) return ''
  return args[0] === 'run' || args[0] === 'exec' ? args[1] ?? '' : args[0] ?? ''
}

function verbIs(verb: string, family: string): boolean {
  return verb === family || verb.startsWith(`${family}:`) || verb.startsWith(`${family}-`)
}

type Family = (c: Cmd, verb: string) => boolean
const ONE_OF = (...ps: string[]) => (c: Cmd): boolean => ps.includes(c.prog)
const SUB = (p: string, sub: string) => (c: Cmd): boolean => c.prog === p && c.args[0] === sub

const FAMILIES: readonly (readonly [Family, string])[] = [
  [(c, v) => ['install', 'i', 'add', 'ci'].includes(v) || (ONE_OF('pip', 'pip3')(c) && c.args[0] === 'install'), 'Install packages'],
  [(c, v) => verbIs(v, 'typecheck') || (c.prog === 'tsc' && c.args.includes('--noEmit')), 'Check types'],
  [(c, v) => verbIs(v, 'lint') || c.prog === 'eslint', 'Lint the code'],
  [(c, v) => verbIs(v, 'format') || c.prog === 'prettier', 'Format the code'],
  [(c, v) => verbIs(v, 'test') || ONE_OF('vitest', 'jest', 'pytest', 'mocha')(c) || SUB('go', 'test')(c) || SUB('cargo', 'test')(c) || SUB('playwright', 'test')(c), 'Run tests'],
  [(c, v) => verbIs(v, 'build') || ONE_OF('tsc', 'make')(c) || c.args[0] === 'build', 'Build the app'],
  [(_c, v) => verbIs(v, 'dev') || v === 'start', 'Start the dev server']
]

const PROGRAMS: Record<string, (c: Cmd, segment: string) => string> = {
  grep: (c) => searchTitle(c.args),
  rg: (c) => searchTitle(c.args),
  ag: (c) => searchTitle(c.args),
  find: (c) => findTitle(c.args),
  cat: (c) => readTitle('cat', c.args),
  sed: (c) => (c.args.includes('-i') ? `Edit ${files(operands(c.args).slice(-1))}` : readTitle('sed', c.args)),
  head: (c) => readTitle('head', c.args),
  tail: (c) => readTitle('tail', c.args),
  less: (c) => readTitle('less', c.args),
  wc: (c) => `Count lines in ${files(operands(c.args)) || 'the output'}`,
  ls: (c) => (operands(c.args)[0] ? `List files in ${baseName(operands(c.args)[0] ?? '')}` : 'List files'),
  cd: (c) => `Go to ${baseName(operands(c.args)[0] ?? '~')}`,
  git: (c) => gitTitle(c.args),
  gh: (c) => `Run gh ${c.args.slice(0, 2).join(' ')}`.trimEnd(),
  python: (c) => scriptTitle('Python', c.args),
  python3: (c) => scriptTitle('Python', c.args),
  node: (c) => scriptTitle('Node', c.args),
  mkdir: (c) => `Create ${files(operands(c.args))}`,
  touch: (c) => `Create ${files(operands(c.args))}`,
  rm: (c) => `Delete ${files(operands(c.args))}`,
  mv: (c) => `Move ${files(operands(c.args).slice(0, -1))}`,
  cp: (c) => `Copy ${files(operands(c.args).slice(0, -1))}`,
  curl: (c) => `Fetch ${hostOf(operands(c.args)[0])}`,
  wget: (c) => `Download ${hostOf(operands(c.args)[0])}`,
  open: (c) => `Open ${files(operands(c.args))}`,
  kill: () => 'Stop a process',
  pkill: () => 'Stop a process',
  ps: () => 'List processes',
  lsof: () => 'Check open ports',
  sleep: (c) => `Wait ${c.args[0] ?? ''}s`.replace(' s', ''),
  jq: () => 'Parse JSON'
}

function hostOf(url: string | undefined): string {
  if (!url) return 'a URL'
  try {
    return new URL(url).host || url
  } catch {
    return baseName(url)
  }
}

function segmentTitle(segment: string): string {
  const cmd = parse(segment)
  const target = redirectTarget(segment)
  if (target && ['cat', 'echo', 'printf', 'tee'].includes(cmd.prog)) return `Write ${target}`
  const verb = pkgVerb(cmd)
  const family = FAMILIES.find(([match]) => match(cmd, verb))?.[1]
  if (family) return family
  const program = PROGRAMS[cmd.prog]?.(cmd, segment)
  if (program) return program
  if (verb) return `Run ${verb}`
  const sub = cmd.args[0] && /^[a-z][\w-]*$/.test(cmd.args[0]) ? ` ${cmd.args[0]}` : ''
  return `Run ${cmd.prog}${sub}`
}

function isGlue(segment: string): boolean {
  return BASH_GLUE.has(parse(segment).prog)
}

function withoutHeredocs(cmd: string): string {
  const kept: string[] = []
  let tag: string | undefined
  for (const line of cmd.split('\n')) {
    if (tag) {
      if (line.trim() === tag) tag = undefined
      continue
    }
    kept.push(line)
    tag = /<<-?\s*['"]?(\w+)['"]?/.exec(line)?.[1]
  }
  return kept.join('\n')
}

export function bashTitle(command: unknown): string | undefined {
  const cmd = nonBlank(command)
  if (cmd === undefined) return undefined
  const segments = withoutHeredocs(cmd).split(BASH_SEQUENCE).map((s) => s.trim()).filter(Boolean)
  const meaningful = segments.filter((s) => !isGlue(s))
  const consequential = meaningful[meaningful.length - 1] ?? segments[segments.length - 1] ?? cmd
  return cap(segmentTitle(consequential))
}
