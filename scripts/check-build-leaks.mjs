#!/usr/bin/env node
// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.

import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'

const OUT = 'out'
const MAIN_STUB = 'main/index.cjs'
const MAIN_BYTECODE = 'main/index.cjsc'
const PRELOAD = 'preload/index.cjs'

const CANARIES = ['SessionManager', 'defaultPorts', 'resolveReleaseChannel', 'PermissionBroker', 'transcriptFrames']

const MAX_STUB_BYTES = 200

const problems = []

function read(rel, encoding = 'utf8') {
  const path = join(OUT, rel)
  if (!existsSync(path)) {
    problems.push(`missing ${path} — run \`npm run build\` first`)
    return null
  }
  return readFileSync(path, encoding)
}

function srcHas(name) {
  try {
    execFileSync('grep', ['-rqw', name, 'src'], { stdio: 'ignore' })
    return true
  } catch {
    return false
  }
}

function commentViolations(code) {
  const found = []
  if (code.includes('/**')) found.push('JSDoc block (/**)')
  if (/^[ \t]*\/\//m.test(code)) found.push('line comment (//)')
  if (code.includes('sourceMappingURL')) found.push('sourceMappingURL reference')
  return found
}

function promptTexts() {
  const dir = 'src/main/prompts'
  if (!existsSync(dir)) return []
  return readdirSync(dir)
    .filter((f) => f.endsWith('.yaml'))
    .map((f) => ({ file: f, phrase: (readFileSync(join(dir, f), 'utf8').match(/[A-Za-z][A-Za-z ']{30,}/) || [])[0] }))
    .filter((p) => p.phrase)
}

const bytecoded = existsSync(join(OUT, MAIN_BYTECODE))

const stub = read(MAIN_STUB)
if (stub !== null && bytecoded) {
  if (Buffer.byteLength(stub) > MAX_STUB_BYTES)
    problems.push(`${MAIN_STUB}: ${Buffer.byteLength(stub)} bytes — expected a bytecode stub, not a bundle`)
  if (!existsSync(join(OUT, 'main/bytecode-loader.cjs')))
    problems.push('main/bytecode-loader.cjs: missing, so the stub cannot load its bytecode')
  for (const name of readdirSync(join(OUT, 'main')).filter((f) => /^_index\./.test(f)))
    problems.push(`main/${name}: the pre-bytecode JS bundle shipped alongside the bytecode`)
}

const mainBody = bytecoded ? read(MAIN_BYTECODE, 'latin1') : stub

for (const rel of bytecoded ? [PRELOAD] : [MAIN_STUB, PRELOAD]) {
  const code = read(rel)
  if (code !== null) for (const violation of commentViolations(code)) problems.push(`${rel}: ${violation}`)
}

if (mainBody !== null) {
  for (const name of CANARIES) {
    if (!srcHas(name)) problems.push(`canary "${name}" no longer exists in src — update CANARIES in this script`)
    else if (new RegExp(`\\b${name}\\b`).test(mainBody)) problems.push(`${bytecoded ? MAIN_BYTECODE : MAIN_STUB}: original identifier "${name}" survived`)
  }

  for (const { file, phrase } of promptTexts())
    if (mainBody.includes(phrase)) problems.push(`prompt text from ${file} is readable in the shipped bundle`)

}

if (!readFileSync('electron-builder.config.cjs', 'utf8').includes("'!out/**/*.map'"))
  problems.push("electron-builder.config.cjs: files must exclude '!out/**/*.map'")

const require = createRequire(join(process.cwd(), 'electron-builder.config.cjs'))
for (const entry of require('./electron-builder.config.cjs').extraResources ?? []) {
  const { from, filter } = typeof entry === 'string' ? { from: entry } : entry
  const globs = [from, ...[filter ?? []].flat()].filter((glob) => !glob.startsWith('!'))
  const pyInDir = !filter && existsSync(from) && statSync(from).isDirectory()
    && readdirSync(from, { recursive: true }).some((f) => String(f).endsWith('.py'))
  if (/^(\.\/)?sidecar(\/|$)/.test(from) || globs.some((glob) => glob.endsWith('.py')) || pyInDir)
    problems.push(`electron-builder.config.cjs: extraResources ships ${from}, which is the sidecar tree or Python source`)
}

if (problems.length) {
  console.error('\nBuild leak check FAILED:')
  for (const problem of problems) console.error(`  ✗ ${problem}`)
  console.error('')
  process.exit(1)
}

console.log(`✓ build leak check passed${bytecoded ? ' (main compiled to V8 bytecode)' : ' (minified JS, no bytecode)'}`)
