// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { createHash } from 'crypto'
import { existsSync, readFileSync } from 'fs'
import { homedir, tmpdir } from 'os'
import { join, sep } from 'path'
import { DIAG_TIMEOUT_MS, gitNet, netEnv, runTool, sshBase, toolEnv } from './net-env'

export interface SshProbe {
  accepted: string | null
  offered: string[]
}

const EMPTY: SshProbe = { accepted: null, offered: [] }

export function parseSshDebug(stderr: string): SshProbe {
  const accepted = /Server accepts key: (\S+)/.exec(stderr)?.[1] ?? null
  const offered = [...stderr.matchAll(/Offering public key: (\S+)/g)].map((m) => m[1]!)
  return { accepted, offered }
}

export async function probeSsh(cwd: string, remote: string): Promise<SshProbe> {
  if (!(await sshBase(cwd, process.env))) return EMPTY
  const env = await netEnv(cwd, { sshOptions: ['-v', '-o', 'BatchMode=yes'] })
  const r = await gitNet(cwd, ['ls-remote', '--heads', remote], env, { timeoutMs: DIAG_TIMEOUT_MS })
  return parseSshDebug(r.stderr)
}

const DEFAULT_KEYS = ['id_ed25519', 'id_ecdsa', 'id_rsa']

export function publicKeyFor(probe: SshProbe, home: string = homedir()): { path: string; text: string } | null {
  const candidates = [...probe.offered, ...DEFAULT_KEYS.map((k) => join(home, '.ssh', k))]
  for (const key of candidates) {
    const pub = `${key}.pub`
    if (existsSync(pub)) return { path: key, text: readFileSync(pub, 'utf8') }
  }
  return null
}

export const tildify = (path: string, home: string = homedir()): string =>
  path === home || path.startsWith(home + sep) || path.startsWith(home + '/') ? `~${path.slice(home.length)}` : path

export interface HostKeyFact {
  type: string
  fingerprint: string
}

export interface ScannedKey extends HostKeyFact {
  line: string
}

export const GITHUB_HOST_KEYS = [
  'SHA256:+DiY3wvvV6TuJJhbpZisF/zLDA0zPMSvHdkr4UvCOqU',
  'SHA256:p2QAMXNIC1TJYWeIOttrVc98/R1BUFWu3/LiyKgUfQM',
  'SHA256:uNiVztksCsDhcc0u9e8BujQXVUpKZIDTMczCvj3tD2s'
]

const TYPE_ORDER = ['ED25519', 'ECDSA', 'RSA']
const rank = (type: string): number => {
  const i = TYPE_ORDER.indexOf(type.toUpperCase())
  return i < 0 ? TYPE_ORDER.length : i
}

const typeOf = (alg: string): string | null =>
  alg === 'ssh-ed25519' ? 'ED25519' : alg === 'ssh-rsa' ? 'RSA' : alg.startsWith('ecdsa-sha2-') ? 'ECDSA' : null

export function parseKeyscan(out: string): ScannedKey[] {
  const keys: ScannedKey[] = []
  for (const m of out.matchAll(/^([^#\s]\S*)\s+(\S+)\s+([A-Za-z0-9+/]+={0,2})\s*$/gm)) {
    const type = typeOf(m[2]!)
    if (!type) continue
    const fingerprint = `SHA256:${createHash('sha256').update(Buffer.from(m[3]!, 'base64')).digest('base64').replace(/=+$/, '')}`
    keys.push({ type, fingerprint, line: `${m[1]} ${m[2]} ${m[3]}` })
  }
  return keys.sort((a, b) => rank(a.type) - rank(b.type))
}

export async function hostKeys(host: string, port: string | null): Promise<ScannedKey[]> {
  const bare = host.replace(/^\[|\]$/g, '')
  const scanArgs = ['-T', '5', ...(port ? ['-p', port] : []), bare]
  const scan = await runTool('ssh-keyscan', scanArgs, { cwd: tmpdir(), env: await toolEnv(), timeoutMs: DIAG_TIMEOUT_MS })
  return parseKeyscan(scan.stdout)
}
