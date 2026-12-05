// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { existsSync } from 'fs'
import { resolve } from 'path'
import type { PushFailure, PushFixRequest } from '@shared/protocol'
import type { PushFixOutcome, PushOutcome } from '../../ports/vcs-service'
import { gitMessage } from './classify'
import { enterPassphrase, pasteToken } from './credential-retry'
import { diagnose, preflightFailure } from './diagnose'
import { cancelSignIn, startSignIn, waitSignIn } from './gh'
import { createBranch, publishGitHub } from './gh-fixes'
import { NET_TIMEOUT_MS, gitNet, gitRead, netEnv } from './net-env'
import { pushWith } from './push'
import { httpsEquivalent, redactUrl } from './remote-url'
import { probeSsh, publicKeyFor } from './ssh-facts'
import { isPushFailure, pushTarget, type PushTarget } from './target'
import { trustHost } from './trust-host'

export const SSH_KEY_SETTINGS_URL = 'https://github.com/settings/ssh/new'

async function useHttps(cwd: string, t: PushTarget): Promise<PushOutcome> {
  const httpsUrl = httpsEquivalent(t.url)
  if (!httpsUrl || t.hasPushUrl) return pushWith(cwd, t, await netEnv(cwd))
  const set = await gitNet(cwd, ['remote', 'set-url', t.remote, httpsUrl], process.env)
  if (!set.ok) {
    return { kind: 'failed', failure: { reason: 'other', fixes: ['retry'], remote: t.remote, detail: gitMessage(set.stderr) } }
  }
  return pushWith(cwd, { ...t, url: httpsUrl }, await netEnv(cwd))
}

async function addSshKey(cwd: string, t: PushTarget): Promise<PushFixOutcome> {
  const key = publicKeyFor(await probeSsh(cwd, t.remote))
  if (key) return { kind: 'ssh-key', publicKey: key.text.trim(), url: SSH_KEY_SETTINGS_URL }
  return { kind: 'failed', failure: { reason: 'ssh-key-refused', fixes: ['retry'], remote: t.remote, url: redactUrl(t.url) } }
}

async function rebaseInProgress(cwd: string): Promise<boolean> {
  for (const dir of ['rebase-merge', 'rebase-apply']) {
    const p = await gitRead(cwd, ['rev-parse', '--git-path', dir])
    if (p && existsSync(resolve(cwd, p))) return true
  }
  return false
}

const stashClash = (t: PushTarget): PushFailure => ({
  reason: 'other',
  fixes: ['retry'],
  remote: t.remote,
  url: redactUrl(t.url),
  detail: 'Pulled, but your uncommitted edits clash with the new changes. Fix the conflict markers, then push. A copy of your edits is in git stash.'
})

async function pullAndPush(cwd: string, t: PushTarget): Promise<PushOutcome> {
  const env = await netEnv(cwd)
  const pull = await gitNet(cwd, ['pull', '--rebase', '--autostash', t.remote, t.branch], env, { timeoutMs: NET_TIMEOUT_MS })
  if (pull.ok && (await gitRead(cwd, ['ls-files', '-u']))) return { kind: 'failed', failure: stashClash(t) }
  if (pull.ok) return pushWith(cwd, t, env)
  if (await rebaseInProgress(cwd)) {
    await gitNet(cwd, ['rebase', '--abort'], process.env)
    return { kind: 'failed', failure: { reason: 'pull-conflict', fixes: [], remote: t.remote, url: redactUrl(t.url) } }
  }
  return { kind: 'failed', failure: await diagnose(cwd, t, pull.stderr) }
}

export async function runPushFix(cwd: string, req: PushFixRequest): Promise<PushFixOutcome> {
  const t = await pushTarget(cwd)
  switch (req.fix) {
    case 'github-sign-in':
      return startSignIn(t.remote)
    case 'github-sign-in-wait':
      return waitSignIn(t.remote)
    case 'github-sign-in-cancel':
      return cancelSignIn()
    case 'publish-github':
      return publishGitHub(cwd, t, req)
    case 'create-branch':
      return createBranch(cwd, t, req)
  }
  if (isPushFailure(t)) return { kind: 'failed', failure: await preflightFailure(cwd, t) }
  switch (req.fix) {
    case 'use-https':
      return useHttps(cwd, t)
    case 'add-ssh-key':
      return addSshKey(cwd, t)
    case 'pull-and-push':
      return pullAndPush(cwd, t)
    case 'paste-token':
      return pasteToken(cwd, t, req)
    case 'enter-passphrase':
      return enterPassphrase(cwd, t, req)
    case 'trust-host':
      return trustHost(cwd, t, req)
  }
}
