// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { PushFailure, PushFix } from '@shared/protocol'
import { basename, dirname, resolve } from 'path'
import { classifyPush, gitMessage, remoteMessage } from './classify'
import { ghInstalled, ghSignedIn } from './gh'
import { DIAG_TIMEOUT_MS, gitNet, gitRead, netEnv, sshBase } from './net-env'
import { httpsEquivalent, parseRemoteUrl, redactUrl } from './remote-url'
import { GITHUB_HOST_KEYS, hostKeys, probeSsh, publicKeyFor, tildify } from './ssh-facts'
import type { PushTarget } from './target'

type Base = Pick<PushFailure, 'remote' | 'url'>

export type Tried = 'token' | 'passphrase'

export const passphraseFixes = (platform: NodeJS.Platform = process.platform): PushFix[] =>
  platform === 'win32' ? ['retry'] : ['enter-passphrase', 'retry']

const isHttp = (url: string): boolean => /^https?$/.test(parseRemoteUrl(url).scheme)

const baseOf = (t: PushTarget): Base => ({ remote: t.remote, url: redactUrl(t.url) })

async function signInFix(url: string): Promise<PushFix[]> {
  if (parseRemoteUrl(url).host?.toLowerCase() !== 'github.com') return []
  return (await ghInstalled()) && !(await ghSignedIn()) ? ['github-sign-in'] : []
}

async function httpsOption(cwd: string, t: PushTarget): Promise<string | null> {
  if (t.hasPushUrl) return null
  const httpsUrl = httpsEquivalent(t.url)
  if (!httpsUrl) return null
  const args = ['push', '--dry-run', '--porcelain', httpsUrl, `HEAD:refs/heads/${t.branch}`]
  const r = await gitNet(cwd, args, await netEnv(cwd), { timeoutMs: DIAG_TIMEOUT_MS })
  return r.ok || classifyPush(`${r.stdout}\n${r.stderr}`) === 'behind' ? httpsUrl : null
}

async function sshRefused(cwd: string, t: PushTarget, base: Base, tried?: Tried): Promise<PushFailure> {
  if (parseRemoteUrl(t.url).scheme !== 'ssh') return { ...base, reason: 'ssh-key-refused', fixes: ['retry'] }
  const probe = await probeSsh(cwd, t.remote)
  if (probe.accepted) {
    const locked: PushFailure = { ...base, reason: 'ssh-passphrase', keyPath: tildify(probe.accepted), fixes: passphraseFixes() }
    return tried === 'passphrase' ? { ...locked, retried: true } : locked
  }
  const httpsUrl = await httpsOption(cwd, t)
  if (httpsUrl) return { ...base, reason: 'ssh-key-refused', httpsUrl, fixes: ['use-https'] }
  const fixes: PushFix[] = await signInFix(t.url)
  const out: PushFailure = { ...base, reason: 'ssh-key-refused', fixes }
  const key = parseRemoteUrl(t.url).host === 'github.com' ? publicKeyFor(probe) : null
  if (key) {
    fixes.push('add-ssh-key')
    out.keyPath = tildify(key.path)
  }
  fixes.push('retry')
  return out
}

async function noAccess(cwd: string, t: PushTarget, base: Base, stderr: string): Promise<PushFailure> {
  const detail = remoteMessage(stderr) || gitMessage(stderr)
  const httpsUrl = parseRemoteUrl(t.url).scheme === 'ssh' ? await httpsOption(cwd, t) : null
  if (httpsUrl) return { ...base, reason: 'no-access', detail, httpsUrl, fixes: ['use-https', 'retry'] }
  return { ...base, reason: 'no-access', detail, fixes: await httpsFixes(t.url) }
}

const httpsFixes = async (url: string): Promise<PushFix[]> =>
  isHttp(url) ? [...(await signInFix(url)), 'paste-token', 'retry'] : ['retry']

async function httpsAuth(t: PushTarget, base: Base, tried?: Tried): Promise<PushFailure> {
  const out: PushFailure = { ...base, reason: 'https-auth', fixes: await httpsFixes(t.url) }
  return tried === 'token' ? { ...out, retried: true } : out
}

export async function hostKeyFailure(cwd: string, t: PushTarget): Promise<PushFailure> {
  const base = baseOf(t)
  const { host, port } = parseRemoteUrl(t.url)
  const plain: PushFailure = { ...base, reason: 'host-key-unknown', fixes: ['retry'] }
  if (!host || !(await sshBase(cwd, process.env))) return plain
  const [key] = await hostKeys(host, port)
  if (!key) return plain
  const published = host.toLowerCase() === 'github.com' && GITHUB_HOST_KEYS.includes(key.fingerprint)
  const hostKey = { host, type: key.type, fingerprint: key.fingerprint, published }
  return { ...base, reason: 'host-key-unknown', hostKey, fixes: ['trust-host'] }
}

const REPO_NAME = /^[A-Za-z0-9._][A-Za-z0-9._-]{0,99}$/
export const validRepoName = (name: string): boolean => REPO_NAME.test(name)

async function repoName(cwd: string): Promise<string | undefined> {
  const common = await gitRead(cwd, ['rev-parse', '--git-common-dir'])
  if (!common) return undefined
  const dir = resolve(cwd, common)
  const name = basename(dir) === '.git' ? basename(dirname(dir)) : basename(dir).replace(/\.git$/, '')
  const safe = name.replace(/[^A-Za-z0-9._-]+/g, '-').slice(0, 100)
  return validRepoName(safe) ? safe : undefined
}

export async function preflightFailure(cwd: string, f: PushFailure): Promise<PushFailure> {
  if (f.reason === 'detached') return { ...f, fixes: ['create-branch'] }
  if (f.reason !== 'no-remote' || !(await ghInstalled())) return f
  if (!(await ghSignedIn())) return { ...f, fixes: ['github-sign-in'] }
  const name = await repoName(cwd)
  return { ...f, fixes: ['publish-github'], ...(name ? { repoName: name } : {}) }
}

export async function diagnose(cwd: string, t: PushTarget, stderr: string, tried?: Tried): Promise<PushFailure> {
  const reason = classifyPush(stderr)
  const base = baseOf(t)
  switch (reason) {
    case 'ssh-key-refused':
      return sshRefused(cwd, t, base, tried)
    case 'https-auth':
      return httpsAuth(t, base, tried)
    case 'host-key-unknown':
      return hostKeyFailure(cwd, t)
    case 'no-access':
      return noAccess(cwd, t, base, stderr)
    case 'behind':
      return { ...base, reason, fixes: ['pull-and-push'] }
    case 'hook-rejected':
      return { ...base, reason, fixes: ['retry'], detail: remoteMessage(stderr) || gitMessage(stderr) }
    case 'other':
      return { ...base, reason, fixes: ['retry'], detail: gitMessage(stderr) }
    case 'no-remote':
    case 'detached':
      return { ...base, reason, fixes: [] }
    default:
      return { ...base, reason, fixes: ['retry'] }
  }
}
