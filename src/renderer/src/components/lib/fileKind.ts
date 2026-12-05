// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export type FileGlyph =
  | 'letters'
  | 'react'
  | 'braces'
  | 'hash'
  | 'angle'
  | 'markdown'
  | 'image'
  | 'shell'
  | 'config'
  | 'lock'
  | 'text'
  | 'file'

export type FileTone = 'blue' | 'yellow' | 'orange' | 'purple' | 'green' | 'slate' | 'grey'

export interface FileKind {
  glyph: FileGlyph
  tone: FileTone
  letters?: string
}

const code = (letters: string, tone: FileTone): FileKind => ({ glyph: 'letters', tone, letters })
const kind = (glyph: FileGlyph, tone: FileTone): FileKind => ({ glyph, tone })

const CONFIG = kind('config', 'grey')
const LOCK = kind('lock', 'grey')
const PLAIN = kind('file', 'grey')

const BY_EXT: Record<string, FileKind> = {
  ts: code('TS', 'blue'),
  mts: code('TS', 'blue'),
  cts: code('TS', 'blue'),
  js: code('JS', 'yellow'),
  mjs: code('JS', 'yellow'),
  cjs: code('JS', 'yellow'),
  tsx: kind('react', 'blue'),
  jsx: kind('react', 'blue'),
  py: code('PY', 'slate'),
  go: code('GO', 'blue'),
  rs: code('RS', 'orange'),
  rb: code('RB', 'orange'),
  java: code('J', 'orange'),
  kt: code('KT', 'purple'),
  kts: code('KT', 'purple'),
  swift: code('SW', 'orange'),
  c: code('C', 'slate'),
  h: code('H', 'slate'),
  cc: code('C++', 'slate'),
  cpp: code('C++', 'slate'),
  cxx: code('C++', 'slate'),
  hpp: code('H', 'slate'),
  cs: code('C#', 'purple'),
  php: code('PHP', 'purple'),
  sql: code('SQL', 'yellow'),
  scala: code('SC', 'orange'),
  dart: code('DT', 'blue'),
  lua: code('LUA', 'blue'),
  ex: code('EX', 'purple'),
  exs: code('EX', 'purple'),
  r: code('R', 'blue'),
  gradle: CONFIG,
  json: kind('braces', 'yellow'),
  jsonc: kind('braces', 'yellow'),
  json5: kind('braces', 'yellow'),
  css: kind('hash', 'slate'),
  scss: kind('hash', 'slate'),
  sass: kind('hash', 'slate'),
  less: kind('hash', 'slate'),
  html: kind('angle', 'orange'),
  htm: kind('angle', 'orange'),
  xml: kind('angle', 'orange'),
  vue: kind('angle', 'green'),
  svelte: kind('angle', 'orange'),
  md: kind('markdown', 'blue'),
  mdx: kind('markdown', 'blue'),
  markdown: kind('markdown', 'blue'),
  png: kind('image', 'purple'),
  jpg: kind('image', 'purple'),
  jpeg: kind('image', 'purple'),
  gif: kind('image', 'purple'),
  webp: kind('image', 'purple'),
  avif: kind('image', 'purple'),
  bmp: kind('image', 'purple'),
  ico: kind('image', 'purple'),
  icns: kind('image', 'purple'),
  svg: kind('image', 'purple'),
  sh: kind('shell', 'green'),
  bash: kind('shell', 'green'),
  zsh: kind('shell', 'green'),
  fish: kind('shell', 'green'),
  ps1: kind('shell', 'green'),
  yml: CONFIG,
  yaml: CONFIG,
  toml: CONFIG,
  ini: CONFIG,
  cfg: CONFIG,
  conf: CONFIG,
  properties: CONFIG,
  plist: CONFIG,
  env: CONFIG,
  lock: LOCK,
  lockb: LOCK,
  txt: kind('text', 'grey'),
  log: kind('text', 'grey'),
  csv: kind('text', 'grey'),
  tsv: kind('text', 'grey')
}

const BY_NAME: Record<string, FileKind> = {
  'package-lock.json': LOCK,
  'pnpm-lock.yaml': LOCK,
  dockerfile: CONFIG,
  makefile: CONFIG,
  license: kind('text', 'grey')
}

export function fileKind(name: string): FileKind {
  const base = (name.split('/').pop() ?? name).toLowerCase()
  const named = BY_NAME[base]
  if (named) return named
  if (base.startsWith('.env')) return CONFIG
  const dot = base.lastIndexOf('.')
  if (dot === 0) return CONFIG
  if (dot < 0) return PLAIN
  return BY_EXT[base.slice(dot + 1)] ?? PLAIN
}
