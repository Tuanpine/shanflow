// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { readdirSync, readFileSync, statSync } from 'fs'
import { join } from 'path'

const MAX_MANIFEST = 256 * 1024
const LIST_CAP = 30
const SCRIPT_VALUE_CAP = 120
const BLOCK_CAP = 3_000
const CANDIDATE_CAP = 5
const SUBDIR_CAP = 15
const MANIFEST_NAMES = [
  'package.json',
  'Makefile',
  'docker-compose.yml',
  'compose.yaml',
  'pyproject.toml',
  'manage.py',
  'Cargo.toml',
  'go.mod',
  'gradlew',
  'pom.xml',
  'index.html'
]

export interface ProjectFingerprint {
  packageJson?: {
    name?: string
    scripts: Record<string, string>
    packageManager?: string
    workspaces?: boolean
  }
  packageManager?: 'pnpm' | 'yarn' | 'bun' | 'npm'
  makeTargets?: string[]
  composeServices?: string[]
  pyprojectScripts?: string[]
  managePy?: boolean
  requirementsTxt?: boolean
  cargo?: boolean
  goMod?: boolean
  gradlew?: boolean
  maven?: boolean
  nodeVersion?: string
  indexHtml?: boolean
  rootEntries?: string[]
  subprojects?: Record<string, string[]>
}

function read(dir: string, name: string): string | null {
  try {
    const path = join(dir, name)
    if (statSync(path).size > MAX_MANIFEST) return null
    return readFileSync(path, 'utf8')
  } catch {
    return null
  }
}

function exists(dir: string, name: string): boolean {
  try {
    statSync(join(dir, name))
    return true
  } catch {
    return false
  }
}

function readPackageJson(dir: string): ProjectFingerprint['packageJson'] {
  const raw = read(dir, 'package.json')
  if (!raw) return undefined
  try {
    const pkg = JSON.parse(raw) as Record<string, unknown>
    const scripts: Record<string, string> = {}
    for (const [k, v] of Object.entries((pkg.scripts as Record<string, unknown>) ?? {})) {
      if (Object.keys(scripts).length >= LIST_CAP) break
      if (typeof v === 'string') scripts[k] = v.slice(0, SCRIPT_VALUE_CAP)
    }
    return {
      ...(typeof pkg.name === 'string' ? { name: pkg.name } : {}),
      scripts,
      ...(typeof pkg.packageManager === 'string' ? { packageManager: pkg.packageManager } : {}),
      ...(pkg.workspaces ? { workspaces: true } : {})
    }
  } catch {
    return undefined
  }
}

function inferPackageManager(
  dir: string,
  pkg: ProjectFingerprint['packageJson']
): ProjectFingerprint['packageManager'] {
  const declared = pkg?.packageManager?.split('@')[0]
  if (declared === 'pnpm' || declared === 'yarn' || declared === 'bun' || declared === 'npm') {
    return declared
  }
  if (exists(dir, 'pnpm-lock.yaml')) return 'pnpm'
  if (exists(dir, 'yarn.lock')) return 'yarn'
  if (exists(dir, 'bun.lockb') || exists(dir, 'bun.lock')) return 'bun'
  if (exists(dir, 'package-lock.json')) return 'npm'
  return pkg ? 'npm' : undefined
}

function readMakeTargets(dir: string): string[] | undefined {
  const raw = read(dir, 'Makefile') ?? read(dir, 'makefile')
  if (!raw) return undefined
  const targets: string[] = []
  for (const line of raw.split('\n')) {
    const m = /^([A-Za-z][A-Za-z0-9_.-]*)\s*:(?!=)/.exec(line)
    const name = m?.[1]
    if (name !== undefined && !targets.includes(name)) targets.push(name)
    if (targets.length >= LIST_CAP) break
  }
  return targets.length ? targets : undefined
}

function readComposeServices(dir: string): string[] | undefined {
  const raw = ['docker-compose.yml', 'docker-compose.yaml', 'compose.yml', 'compose.yaml']
    .map((f) => read(dir, f))
    .find((c) => c !== null)
  if (!raw) return undefined
  const services: string[] = []
  let inServices = false
  for (const line of raw.split('\n')) {
    if (/^services:\s*$/.test(line)) {
      inServices = true
      continue
    }
    if (inServices) {
      if (/^\S/.test(line) && !/^\s*#/.test(line)) break
      const m = /^ {2}([A-Za-z0-9_.-]+):\s*$/.exec(line)
      const svc = m?.[1]
      if (svc !== undefined) services.push(svc)
      if (services.length >= LIST_CAP) break
    }
  }
  return services.length ? services : undefined
}

function readPyprojectScripts(dir: string): string[] | undefined {
  const raw = read(dir, 'pyproject.toml')
  if (!raw) return undefined
  const scripts: string[] = []
  let inScripts = false
  for (const line of raw.split('\n')) {
    if (/^\[(?:project|tool\.poetry)\.scripts\]\s*$/.test(line)) {
      inScripts = true
      continue
    }
    if (inScripts) {
      if (/^\[/.test(line)) inScripts = false
      const m = /^([A-Za-z0-9_-]+)\s*=/.exec(line)
      const scr = m?.[1]
      if (inScripts && scr !== undefined) scripts.push(scr)
      if (scripts.length >= LIST_CAP) break
    }
  }
  return scripts.length ? scripts : undefined
}

function readNodeVersion(dir: string): string | undefined {
  const nvmrc = read(dir, '.nvmrc')?.trim()
  if (nvmrc) return nvmrc.split('\n')[0]
  const tools = read(dir, '.tool-versions')
  const m = tools ? /^nodejs\s+(\S+)/m.exec(tools) : null
  return m?.[1]
}

function scanBareRoot(
  dir: string
): Pick<ProjectFingerprint, 'indexHtml' | 'rootEntries' | 'subprojects'> {
  let entries: { name: string; dir: boolean }[]
  try {
    entries = readdirSync(dir, { withFileTypes: true })
      .filter((e) => !e.name.startsWith('.') && e.name !== 'node_modules')
      .map((e) => ({ name: e.name, dir: e.isDirectory() }))
      .sort((a, b) => Number(b.dir) - Number(a.dir) || a.name.localeCompare(b.name))
  } catch {
    return {}
  }
  const subprojects: Record<string, string[]> = {}
  for (const e of entries.filter((x) => x.dir).slice(0, SUBDIR_CAP)) {
    const manifests = MANIFEST_NAMES.filter((name) => exists(join(dir, e.name), name))
    if (manifests.length) subprojects[e.name] = manifests
  }
  return {
    ...(exists(dir, 'index.html') ? { indexHtml: true } : {}),
    ...(entries.length
      ? { rootEntries: entries.slice(0, LIST_CAP).map((e) => (e.dir ? `${e.name}/` : e.name)) }
      : {}),
    ...(Object.keys(subprojects).length ? { subprojects } : {})
  }
}

function statesNothingRunnable(fp: ProjectFingerprint): boolean {
  return (
    !fp.packageJson &&
    !fp.makeTargets &&
    !fp.composeServices &&
    !fp.pyprojectScripts &&
    !fp.managePy &&
    !fp.cargo &&
    !fp.goMod &&
    !fp.gradlew &&
    !fp.maven
  )
}

export function collectFingerprint(projectPath: string): ProjectFingerprint {
  const packageJson = readPackageJson(projectPath)
  const packageManager = inferPackageManager(projectPath, packageJson)
  const makeTargets = readMakeTargets(projectPath)
  const composeServices = readComposeServices(projectPath)
  const pyprojectScripts = readPyprojectScripts(projectPath)
  const nodeVersion = readNodeVersion(projectPath)
  const fp: ProjectFingerprint = {
    ...(packageJson ? { packageJson } : {}),
    ...(packageManager ? { packageManager } : {}),
    ...(makeTargets ? { makeTargets } : {}),
    ...(composeServices ? { composeServices } : {}),
    ...(pyprojectScripts ? { pyprojectScripts } : {}),
    ...(exists(projectPath, 'manage.py') ? { managePy: true } : {}),
    ...(exists(projectPath, 'requirements.txt') ? { requirementsTxt: true } : {}),
    ...(exists(projectPath, 'Cargo.toml') ? { cargo: true } : {}),
    ...(exists(projectPath, 'go.mod') ? { goMod: true } : {}),
    ...(exists(projectPath, 'gradlew') ? { gradlew: true } : {}),
    ...(exists(projectPath, 'pom.xml') || exists(projectPath, 'mvnw') ? { maven: true } : {}),
    ...(nodeVersion ? { nodeVersion } : {})
  }
  return statesNothingRunnable(fp) ? { ...fp, ...scanBareRoot(projectPath) } : fp
}

export function fingerprintCandidates(fp: ProjectFingerprint): string[] {
  const out: string[] = []
  if (fp.packageJson && fp.packageManager) {
    for (const name of ['dev', 'start', 'serve', 'develop', 'watch']) {
      if (fp.packageJson.scripts[name]) out.push(`${fp.packageManager} run ${name}`)
    }
  }
  for (const target of ['dev', 'run', 'start', 'serve', 'up']) {
    if (fp.makeTargets?.includes(target)) out.push(`make ${target}`)
  }
  if (fp.composeServices?.length) out.push('docker compose up')
  if (fp.managePy) out.push('python manage.py runserver')
  if (fp.cargo) out.push('cargo run')
  if (fp.goMod) out.push('go run .')
  if (fp.gradlew) out.push('./gradlew run')
  if (!out.length) {
    if (fp.indexHtml) out.push('python3 -m http.server 8000')
    for (const [dir, manifests] of Object.entries(fp.subprojects ?? {})) {
      if (manifests.length === 1 && manifests[0] === 'index.html') {
        out.push(`python3 -m http.server 8000 -d ${dir}`)
      }
    }
  }
  return out.slice(0, CANDIDATE_CAP)
}

export function fingerprintBlock(fp: ProjectFingerprint): string {
  let json = JSON.stringify(fp)
  if (json === '{}') return ''
  if (json.length > BLOCK_CAP && fp.packageJson) {
    json = JSON.stringify({
      ...fp,
      packageJson: { ...fp.packageJson, scripts: Object.keys(fp.packageJson.scripts) }
    })
  }
  return json.length > BLOCK_CAP ? json.slice(0, BLOCK_CAP) : json
}
