// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { PushReason } from '@shared/protocol'
import { redactUrl } from './remote-url'

export type ClassifiedReason = Exclude<PushReason, 'ssh-passphrase' | 'pull-conflict'>

const RULES: [RegExp, ClassifiedReason, 'local'?][] = [
  [/remote host identification has changed/i, 'other'],
  [
    /could not resolve host|could not resolve hostname|failed to connect to|couldn't connect to server|network is unreachable|connection timed out|operation timed out|connection refused|no route to host|temporary failure in name resolution|nodename nor servname|connection reset by peer|kex_exchange_identification/i,
    'offline',
    'local'
  ],
  [/host key verification failed/i, 'host-key-unknown'],
  [/\[rejected\][^\n]*\((fetch first|non-fast-forward)\)/i, 'behind'],
  [/\[remote rejected\]/i, 'hook-rejected'],
  [/permission to \S+ denied to|repository not found|returned error: 403/i, 'no-access'],
  [
    /could not read (username|password) for|authentication failed for|invalid username or (password|token)|terminal prompts disabled|returned error: 401/i,
    'https-auth'
  ],
  [/permission denied \(publickey/i, 'ssh-key-refused'],
  [/does not appear to be a git repository|no configured push destination/i, 'no-remote'],
  [/you are not currently on a branch/i, 'detached']
]

export function classifyPush(stderr: string): ClassifiedReason {
  const local = stderr
    .split(/\r?\n/)
    .filter((l) => !/^remote:/.test(l))
    .join('\n')
  for (const [re, reason, scope] of RULES) if (re.test(scope ? local : stderr)) return reason
  return 'other'
}

const MAX_REMOTE_LINES = 20
const MAX_MESSAGE = 2000

export function remoteMessage(stderr: string): string {
  const lines = stderr
    .split(/\r?\n/)
    .filter((l) => /^remote:/.test(l))
    .map((l) => l.replace(/^remote:\s?/, '').replace(/\s+$/, ''))
    .filter((l) => l.trim().length > 0)
  return redactUrl(lines.slice(0, MAX_REMOTE_LINES).join('\n'))
}

export function gitMessage(stderr: string): string {
  const text = stderr
    .split(/\r?\n/)
    .filter((l) => !/^hint:/.test(l) && !/^Command failed:/.test(l))
    .join('\n')
    .trim()
  return redactUrl(text.slice(0, MAX_MESSAGE))
}
