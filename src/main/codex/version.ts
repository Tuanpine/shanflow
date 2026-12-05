// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export const CODEX_VERSION_WINDOW = { min: '0.160.0', maxExclusive: '0.168.0' } as const

export const CODEX_TESTED_MAX = '0.167.0'

export type VersionPolicy = 'strict' | 'same-major' | 'allow-newer'

export type VersionStanding = 'tested' | 'newer' | 'newer-major' | 'older' | 'unparsed'

interface Semver {
  readonly major: number
  readonly minor: number
  readonly patch: number
  readonly prerelease: readonly string[]
}

const IDENTIFIERS = '[0-9A-Za-z-]+(?:\\.[0-9A-Za-z-]+)*'
const VERSION_TEXT = `\\d+\\.\\d+\\.\\d+(?:-${IDENTIFIERS})?`
const SEMVER = new RegExp(`^(\\d+)\\.(\\d+)\\.(\\d+)(?:-(${IDENTIFIERS}))?(?:\\+${IDENTIFIERS})?$`)
const VERSION_IN_TEXT = new RegExp(VERSION_TEXT)
const USER_AGENT_VERSION = new RegExp(`^[^/]+/(${VERSION_TEXT})`)
const NUMERIC = /^\d+$/
const MINORS_PER_MAJOR = 1000
const ZERO: Semver = { major: 0, minor: 0, patch: 0, prerelease: [] }

const ACCEPTED: Record<VersionPolicy, ReadonlySet<VersionStanding>> = {
  strict: new Set(['tested']),
  'same-major': new Set(['tested', 'newer']),
  'allow-newer': new Set(['tested', 'newer', 'newer-major'])
}

const SKEW_POLICY: ReadonlyMap<string, VersionPolicy> = new Map<string, VersionPolicy>([
  ['strict', 'strict'],
  ['allow', 'allow-newer']
])

function parseSemver(version: string): Semver | undefined {
  const m = SEMVER.exec(version)
  if (!m) return undefined
  return { major: Number(m[1]), minor: Number(m[2]), patch: Number(m[3]), prerelease: m[4]?.split('.') ?? [] }
}

const MIN = parseSemver(CODEX_VERSION_WINDOW.min) ?? ZERO
const TESTED = parseSemver(CODEX_TESTED_MAX) ?? ZERO
const NEWER_FROM = parseSemver(`${CODEX_VERSION_WINDOW.maxExclusive}-0`) ?? ZERO

function compareIdentifiers(a: string, b: string): number {
  const aNumeric = NUMERIC.test(a)
  const bNumeric = NUMERIC.test(b)
  if (aNumeric && bNumeric) return Number(a) - Number(b)
  if (aNumeric !== bNumeric) return aNumeric ? -1 : 1
  return a < b ? -1 : a > b ? 1 : 0
}

function comparePrerelease(a: readonly string[], b: readonly string[]): number {
  if (a.length === 0 || b.length === 0) return b.length - a.length
  const order = a.map((id, i) => (i < b.length ? compareIdentifiers(id, String(b[i])) : 0)).find((o) => o !== 0)
  return order ?? a.length - b.length
}

function compareSemver(a: Semver, b: Semver): number {
  return a.major - b.major || a.minor - b.minor || a.patch - b.patch || comparePrerelease(a.prerelease, b.prerelease)
}

export function compareVersions(a: string, b: string): number {
  return compareSemver(parseSemver(a) ?? ZERO, parseSemver(b) ?? ZERO)
}

export function versionStanding(version: string): VersionStanding {
  const v = parseSemver(version)
  if (!v) return 'unparsed'
  if (compareSemver(v, MIN) < 0) return 'older'
  if (compareSemver(v, NEWER_FROM) < 0) return 'tested'
  return v.major === TESTED.major ? 'newer' : 'newer-major'
}

export function versionAccepted(version: string, policy: VersionPolicy): boolean {
  return ACCEPTED[policy].has(versionStanding(version))
}

export function versionSkew(version: string): number {
  const v = parseSemver(version)
  if (!v || compareSemver(v, NEWER_FROM) < 0) return 0
  return (v.major - TESTED.major) * MINORS_PER_MAJOR + v.minor - TESTED.minor
}

export function supportedVersionsLabel(): string {
  return `${MIN.major}.${MIN.minor}.x–${TESTED.major}.${TESTED.minor}.x`
}

export function versionPolicyFromEnv(env: NodeJS.ProcessEnv): VersionPolicy {
  return SKEW_POLICY.get(env.CCUI_CODEX_VERSION_SKEW ?? '') ?? 'same-major'
}

export function versionInText(text: string): string | undefined {
  return VERSION_IN_TEXT.exec(text)?.[0]
}

export function parseUserAgentVersion(userAgent: string): string | undefined {
  return USER_AGENT_VERSION.exec(userAgent)?.[1]
}
