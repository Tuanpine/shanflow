#!/usr/bin/env node
// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { spawnSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const appRoot = join(dirname(fileURLToPath(import.meta.url)), '..')
const OUT = join(appRoot, 'src/main/codex/server/protocol')
const README = 'README.md'
const SCHEMA_BUNDLE = 'codex_app_server_protocol.schemas.json'
const DRIFT_LIST_MAX = 40

const check = process.argv.includes('--check')
const bin = process.env.CODEX_BIN
if (!bin) {
  console.error('codex:bindings: set CODEX_BIN to the pinned codex binary (codex-cli 0.167.0)')
  process.exit(2)
}

const temps = []
const tempDir = (prefix) => {
  const dir = mkdtempSync(join(tmpdir(), prefix))
  temps.push(dir)
  return dir
}

const isolatedEnv = { ...process.env, HOME: tempDir('codex-user-home-'), CODEX_HOME: tempDir('codex-home-') }

function run(args) {
  const r = spawnSync(bin, args, { encoding: 'utf8', env: isolatedEnv })
  if (r.status !== 0) throw new Error(`codex ${args.join(' ')} failed: ${r.stderr || r.error?.message}`)
  return r.stdout.trim()
}

function generate(dir) {
  const schemaGen = tempDir('codex-schema-')
  run(['app-server', 'generate-ts', '-o', dir])
  run(['app-server', 'generate-json-schema', '-o', schemaGen])
  const bundle = JSON.parse(readFileSync(join(schemaGen, SCHEMA_BUNDLE), 'utf8'))
  mkdirSync(join(dir, 'schema'))
  writeFileSync(join(dir, 'schema', SCHEMA_BUNDLE), JSON.stringify(bundle) + '\n')
}

function overwrite(fresh) {
  for (const entry of readdirSync(OUT)) if (entry !== README) rmSync(join(OUT, entry), { recursive: true })
  cpSync(fresh, OUT, { recursive: true })
  console.log(`codex:bindings: wrote ${OUT}`)
}

function filesUnder(root, dir = root) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    return statSync(path).isDirectory() ? filesUnder(root, path) : [relative(root, path)]
  })
}

function drift(fresh) {
  const checkedIn = new Set(filesUnder(OUT).filter((f) => f !== README))
  const generated = new Set(filesUnder(fresh))
  const added = [...generated].filter((f) => !checkedIn.has(f))
  const removed = [...checkedIn].filter((f) => !generated.has(f))
  const changed = [...generated].filter((f) => checkedIn.has(f) && !readFileSync(join(OUT, f)).equals(readFileSync(join(fresh, f))))
  return { added, removed, changed }
}

function pinProblem(version) {
  const readme = join(OUT, README)
  const pinned = existsSync(readme) ? /`(codex-cli [^`]+)` \(pinned\)/.exec(readFileSync(readme, 'utf8'))?.[1] : undefined
  if (pinned === version) return undefined
  return `${README} names ${pinned ?? 'no generator'} but CODEX_BIN is ${version}`
}

function report(version, found) {
  const kinds = Object.entries(found).filter(([, files]) => files.length)
  const pin = pinProblem(version)
  if (!kinds.length && !pin) {
    console.log(`codex:bindings:check: protocol/ matches ${version}`)
    return 0
  }
  console.error(`codex:bindings:check: DRIFT between src/main/codex/server/protocol and ${version}`)
  if (pin) console.error(`  pin: ${pin}`)
  for (const [kind, files] of kinds) {
    console.error(`  ${kind}: ${files.length}`)
    for (const f of files.slice(0, DRIFT_LIST_MAX)) console.error(`    ${f}`)
    if (files.length > DRIFT_LIST_MAX) console.error(`    … ${files.length - DRIFT_LIST_MAX} more`)
  }
  console.error('Regenerate with `npm run codex:bindings` from the pinned binary (documents/engineering/codex-bump-playbook.md).')
  return 1
}

let status = 0
try {
  const version = run(['--version'])
  console.log(`codex:bindings: ${version}`)
  const fresh = tempDir('codex-bindings-')
  generate(fresh)
  if (check) status = report(version, drift(fresh))
  else overwrite(fresh)
} catch (error) {
  console.error(error.message)
  status = 2
} finally {
  for (const dir of temps) rmSync(dir, { recursive: true, force: true })
}
process.exit(status)
