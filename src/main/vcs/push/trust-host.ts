// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'fs'
import { homedir, tmpdir } from 'os'
import { join } from 'path'
import type { PushFixRequest } from '@shared/protocol'
import type { PushOutcome } from '../../ports/vcs-service'
import { hostKeyFailure } from './diagnose'
import { netEnv } from './net-env'
import { pushWith } from './push'
import { parseRemoteUrl } from './remote-url'
import { hostKeys } from './ssh-facts'
import type { PushTarget } from './target'

const shellQuote = (s: string): string => `'${s.replace(/'/g, `'\\''`)}'`

function rememberHost(line: string): void {
  try {
    const dir = join(homedir(), '.ssh')
    mkdirSync(dir, { recursive: true, mode: 0o700 })
    const file = join(dir, 'known_hosts')
    const prev = existsSync(file) ? readFileSync(file, 'utf8') : ''
    appendFileSync(file, `${prev && !prev.endsWith('\n') ? '\n' : ''}${line}\n`, { mode: 0o600 })
  } catch {
  }
}

export async function trustHost(
  cwd: string,
  t: PushTarget,
  req: Extract<PushFixRequest, { fix: 'trust-host' }>
): Promise<PushOutcome> {
  const { host, port } = parseRemoteUrl(t.url)
  const [key] = host ? await hostKeys(host, port) : []
  if (key?.fingerprint !== req.fingerprint) return { kind: 'failed', failure: await hostKeyFailure(cwd, t) }
  const dir = mkdtempSync(join(tmpdir(), 'shanflow-hostkey-'))
  try {
    const file = join(dir, 'known_hosts').replace(/\\/g, '/')
    writeFileSync(file, `${key.line}\n`)
    const pin = ['-o', shellQuote(`UserKnownHostsFile="${file}"`), '-o', 'StrictHostKeyChecking=yes', '-o', 'BatchMode=yes']
    const r = await pushWith(cwd, t, await netEnv(cwd, { sshOptions: pin }))
    if (r.kind === 'ok' || r.failure.reason !== 'host-key-unknown') rememberHost(key.line)
    return r
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}
