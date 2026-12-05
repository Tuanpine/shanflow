// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
const EXT_LANG: Record<string, string> = {
  ts: 'typescript',
  tsx: 'typescript',
  mts: 'typescript',
  cts: 'typescript',
  js: 'javascript',
  jsx: 'javascript',
  mjs: 'javascript',
  cjs: 'javascript',
  json: 'json',
  java: 'java',
  html: 'xml',
  htm: 'xml',
  xml: 'xml',
  svg: 'xml',
  css: 'css',
  scss: 'scss',
  less: 'less',
  py: 'python',
  sh: 'bash',
  bash: 'bash',
  zsh: 'bash',
  yml: 'yaml',
  yaml: 'yaml',
  go: 'go',
  rs: 'rust',
  c: 'c',
  h: 'c',
  cc: 'cpp',
  cpp: 'cpp',
  cxx: 'cpp',
  hpp: 'cpp',
  rb: 'ruby',
  php: 'php',
  swift: 'swift',
  kt: 'kotlin',
  kts: 'kotlin',
  sql: 'sql',
  md: 'markdown',
  markdown: 'markdown'
}

export function langFromExt(path: string): string {
  const dot = path.lastIndexOf('.')
  if (dot < 0) return 'plain'
  const ext = path.slice(dot + 1).toLowerCase()
  return EXT_LANG[ext] ?? 'plain'
}

const IMG_MIME: Record<string, string> = {
  png: 'image/png',
  apng: 'image/apng',
  avif: 'image/avif',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  bmp: 'image/bmp',
  ico: 'image/x-icon'
}

export function imageMime(path: string): string | null {
  const dot = path.lastIndexOf('.')
  if (dot < 0) return null
  return IMG_MIME[path.slice(dot + 1).toLowerCase()] ?? null
}

export function langLabel(lang: string): string {
  const LABELS: Record<string, string> = {
    typescript: 'TypeScript',
    javascript: 'JavaScript',
    json: 'JSON',
    java: 'Java',
    xml: 'HTML',
    css: 'CSS',
    scss: 'SCSS',
    less: 'Less',
    python: 'Python',
    bash: 'Shell',
    yaml: 'YAML',
    go: 'Go',
    rust: 'Rust',
    c: 'C',
    cpp: 'C++',
    ruby: 'Ruby',
    php: 'PHP',
    swift: 'Swift',
    kotlin: 'Kotlin',
    sql: 'SQL',
    markdown: 'Markdown',
    plain: 'Plain Text'
  }
  return LABELS[lang] ?? 'Plain Text'
}
