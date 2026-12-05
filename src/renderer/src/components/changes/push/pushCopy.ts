// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { PushFailure, PushFix } from '@shared/protocol'

export const FIX_LABEL: Record<PushFix, string> = {
  retry: 'Retry',
  'use-https': 'Use HTTPS sign-in',
  'add-ssh-key': 'Add key to GitHub',
  'pull-and-push': 'Pull and push',
  'paste-token': 'Paste a token',
  'enter-passphrase': 'Enter passphrase',
  'trust-host': 'Trust and push',
  'github-sign-in': 'Sign in with GitHub',
  'publish-github': 'Publish to GitHub',
  'create-branch': 'Create branch'
}

export function hostOf(url: string | undefined): string | null {
  if (!url) return null
  const m = /^[a-z][a-z0-9+.-]*:\/\/(?:[^@/]*@)?([^/:]+)/i.exec(url) ?? /^(?:[^@/]+@)?([^/:]{2,}):/.exec(url)
  return m?.[1] ?? null
}

const NAMED: [RegExp, string][] = [
  [/(^|\.)github\.com$/i, 'GitHub'],
  [/(^|\.)gitlab\.com$/i, 'GitLab'],
  [/(^|\.)bitbucket\.org$/i, 'Bitbucket']
]

export function pushHost(url: string | undefined): string {
  const host = hostOf(url)
  if (!host) return 'the remote'
  return NAMED.find(([re]) => re.test(host))?.[1] ?? host
}

export interface FailureCopy {
  title: string
  body: string | null
  tone: 'neutral' | 'error'
}

function sshRefusedBody(f: PushFailure, h: string): string {
  if (f.fixes.includes('use-https')) return `You're signed in to ${h} over HTTPS. Push that way instead?`
  if (f.fixes.includes('github-sign-in')) return `Sign in with ${h} to push over HTTPS, or add an SSH key.`
  if (f.keyPath) return `Add this computer's key (${f.keyPath}) to your ${h} account, then retry.`
  return `Add an SSH key to your ${h} account, then retry.`
}

function passphraseBody(f: PushFailure): string {
  if (!f.fixes.includes('enter-passphrase')) return 'Unlock it with ssh-add in a terminal, then retry.'
  if (f.retried) return "That passphrase didn't work."
  return `Enter the passphrase for ${f.keyPath ?? 'your key'}. It's used for this push only.`
}

function httpsAuthBody(f: PushFailure, h: string): string {
  if (f.retried) return `${h} didn't accept that token.`
  if (f.fixes.includes('github-sign-in')) return `Sign in with ${h}, or push with an access token.`
  if (f.fixes.includes('paste-token')) return `Push with an access token from your ${h} account.`
  return `Sign in to ${h} from a terminal, then retry.`
}

function noRemoteBody(f: PushFailure): string {
  if (f.fixes.includes('publish-github')) return 'Publish it to GitHub to push.'
  if (f.fixes.includes('github-sign-in')) return 'Sign in with GitHub to publish it there.'
  return 'Add a remote to push.'
}

function hostKeyCopy(f: PushFailure): [string, string] {
  if (f.hostKey) return [`First time connecting to ${f.hostKey.host}`, 'Check the fingerprint before you trust it.']
  return [`First time connecting to ${hostOf(f.url) ?? f.remote}`, 'Connect once from a terminal to trust it, then retry.']
}

export function failureCopy(f: PushFailure): FailureCopy {
  const h = pushHost(f.url)
  const r = f.remote
  const error = (title: string, body: string | null = null): FailureCopy => ({ title, body, tone: 'error' })
  switch (f.reason) {
    case 'ssh-key-refused':
      return error(`${h} didn't accept your SSH key`, sshRefusedBody(f, h))
    case 'ssh-passphrase':
      return error('Your SSH key is locked', passphraseBody(f))
    case 'host-key-unknown':
      return error(...hostKeyCopy(f))
    case 'https-auth':
      return error(`Sign-in needed for ${h}`, httpsAuthBody(f, h))
    case 'no-access':
      return error("Your account can't push to this repo")
    case 'behind':
      return error(`${r} has commits you don't have`, 'Pull them in, then push. Your uncommitted changes are kept.')
    case 'pull-conflict':
      return error('Pull hit conflicts', 'Nothing changed. Merge in a terminal or ask the agent.')
    case 'hook-rejected':
      return error(`${r} rejected the push`)
    case 'no-remote':
      return error('This repo has no remote', noRemoteBody(f))
    case 'detached':
      return error("You're not on a branch", 'Create a branch for these commits, then push.')
    case 'offline':
      return {
        title: `Can't reach ${r}`,
        body: "You're offline. Your commits are safe locally; push when you're back.",
        tone: 'neutral'
      }
    case 'other':
      return error('Push failed')
  }
}
