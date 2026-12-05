#!/usr/bin/env node
// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.

import { existsSync, rmSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'

const OUT_MAIN = join('out', 'main')
const BUNDLE_JS = join(OUT_MAIN, '_index.cjs')
const BYTECODE = join(OUT_MAIN, 'index.cjsc')
const COMPILER = join('scripts', 'bytecode-appmode-compiler.cjs')

if (!existsSync(BYTECODE)) {
  console.log('• no bytecode in out/main — nothing to recompile')
  process.exit(0)
}

if (!existsSync(BUNDLE_JS))
  fail(
    `${BUNDLE_JS} is missing, so the app-mode recompile cannot run and out/main/index.cjsc is the ` +
      `node-mode cache the app will reject. Set bytecode.removeBundleJS to false in ` +
      `electron.vite.config.ts.`
  )

const electron = createRequire(import.meta.url)('electron')
if (typeof electron !== 'string') fail('could not resolve the Electron binary path')

const before = statSync(BYTECODE).size
let written
try {
  written = execFileSync(electron, [COMPILER], {
    env: { ...process.env, BYTECODE_IN: BUNDLE_JS, BYTECODE_OUT: BYTECODE },
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe']
  }).trim()
} catch (error) {
  fail(`the app-mode compile failed\n${error.stderr || error.message}`)
}

rmSync(BUNDLE_JS, { force: true })
rmSync(`${BUNDLE_JS}.map`, { force: true })

console.log(`✓ main bytecode recompiled in Electron app mode (${before} → ${written} bytes)`)

function fail(message) {
  console.error(`\nBytecode recompile FAILED:\n  ✗ ${message}\n`)
  process.exit(1)
}
