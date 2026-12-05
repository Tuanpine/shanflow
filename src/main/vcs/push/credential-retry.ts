// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { PushFailure, PushFix, PushFixRequest, PushReason } from '@shared/protocol'
import type { PushOutcome } from '../../ports/vcs-service'
import { withAskpass } from './askpass'
import { passphraseFixes } from './diagnose'
import { gitNet, netEnv } from './net-env'
import { pushWith } from './push'
import { parseRemoteUrl, redactUrl, type ParsedRemote } from './remote-url'
import type { PushTarget } from './target'

type Req<K extends PushFixRequest['fix']> = Extract<PushFixRequest, { fix: K }>

const MAX_LEN = 1000
const lineSafe = (s: string): boolean => s.length > 0 && s.length <= MAX_LEN && !/[\r\n\0]/.test(s)
const passphraseSafe = (s: string): boolean => s.length > 0 && s.length <= MAX_LEN && !/[\n\0]/.test(s)

function failed(t: PushTarget, reason: PushReason, fixes: PushFix[], detail?: string): PushOutcome {
  const failure: PushFailure = { reason, fixes, remote: t.remote, url: redactUrl(t.url) }
  return { kind: 'failed', failure: detail ? { ...failure, detail } : failure }
}

function scrubbed(r: PushOutcome, secret: string): PushOutcome {
  if (r.kind !== 'failed' || !r.failure.detail?.includes(secret)) return r
  return { kind: 'failed', failure: { ...r.failure, detail: r.failure.detail.split(secret).join('•••') } }
}

async function remember(cwd: string, p: ParsedRemote, username: string, token: string): Promise<void> {
  const host = p.port ? `${p.host}:${p.port}` : p.host
  const input = `protocol=${p.scheme}\nhost=${host}\nusername=${username}\npassword=${token}\n\n`
  await gitNet(cwd, ['credential', 'approve'], await netEnv(cwd), { input })
}

export async function pasteToken(cwd: string, t: PushTarget, req: Req<'paste-token'>): Promise<PushOutcome> {
  const p = parseRemoteUrl(t.url)
  if (!/^https?$/.test(p.scheme) || !p.host) return failed(t, 'other', ['retry'], 'A token only works with an HTTPS remote')
  if (!lineSafe(req.username) || !lineSafe(req.token)) {
    return failed(t, 'https-auth', ['paste-token', 'retry'], "That username or token can't be used")
  }
  const env = await netEnv(cwd)
  const { value } = await withAskpass({ kind: 'token', user: req.username, secret: req.token }, (ask) =>
    pushWith(cwd, t, { ...env, ...ask }, { preArgs: ['-c', 'credential.helper='], tried: 'token' })
  )
  if (value.kind === 'ok' && req.remember) await remember(cwd, p, req.username, req.token)
  return scrubbed(value, req.token)
}

const PASSPHRASE_SSH = [
  '-o', 'NumberOfPasswordPrompts=1',
  '-o', 'PasswordAuthentication=no',
  '-o', 'KbdInteractiveAuthentication=no'
]

export async function enterPassphrase(
  cwd: string,
  t: PushTarget,
  req: Req<'enter-passphrase'>,
  platform: NodeJS.Platform = process.platform
): Promise<PushOutcome> {
  if (platform === 'win32') return failed(t, 'ssh-passphrase', passphraseFixes(platform))
  if (!passphraseSafe(req.passphrase)) {
    return failed(t, 'ssh-passphrase', passphraseFixes(platform), "That passphrase can't be used")
  }
  const env = await netEnv(cwd, { sshOptions: PASSPHRASE_SSH })
  const { value, badPassphrase } = await withAskpass({ kind: 'passphrase', secret: req.passphrase }, (ask) =>
    pushWith(cwd, t, { ...env, ...ask }, { tried: 'passphrase' })
  )
  if (value.kind === 'failed' && badPassphrase) {
    const failure: PushFailure = { ...value.failure, reason: 'ssh-passphrase', retried: true, fixes: passphraseFixes(platform) }
    return { kind: 'failed', failure }
  }
  return scrubbed(value, req.passphrase)
}
