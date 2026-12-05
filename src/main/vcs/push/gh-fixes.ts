// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { PushFailure, PushFixRequest } from '@shared/protocol'
import type { PushFixOutcome } from '../../ports/vcs-service'
import { gitMessage } from './classify'
import { preflightFailure, validRepoName } from './diagnose'
import { gh } from './gh'
import { gitNet, gitRead } from './net-env'
import { push } from './push'
import { isPushFailure, type PushTarget } from './target'

type Req<K extends PushFixRequest['fix']> = Extract<PushFixRequest, { fix: K }>

const PUBLISH_TIMEOUT_MS = 60_000

const failed = (failure: PushFailure): PushFixOutcome => ({ kind: 'failed', failure })

export async function publishGitHub(cwd: string, t: PushTarget | PushFailure, req: Req<'publish-github'>): Promise<PushFixOutcome> {
  if (!isPushFailure(t) || t.reason !== 'no-remote') return push(cwd)
  const now = await preflightFailure(cwd, t)
  if (!validRepoName(req.name)) return failed({ ...now, detail: "That isn't a valid repo name" })
  if (!now.fixes.includes('publish-github')) return failed(now)
  const visibility = req.private ? '--private' : '--public'
  const args = ['repo', 'create', req.name, visibility, '--source', '.', '--remote', t.remote]
  const r = await gh(args, { cwd, timeoutMs: PUBLISH_TIMEOUT_MS })
  if (!r.ok) return failed({ ...now, reason: 'other', fixes: ['publish-github'], detail: gitMessage(r.stderr) })
  return push(cwd)
}

export async function createBranch(cwd: string, t: PushTarget | PushFailure, req: Req<'create-branch'>): Promise<PushFixOutcome> {
  if (!isPushFailure(t) || t.reason !== 'detached') return push(cwd)
  const again: PushFailure = { ...t, fixes: ['create-branch'] }
  const valid = !req.name.startsWith('-') && (await gitRead(cwd, ['check-ref-format', '--branch', req.name]))
  if (!valid) return failed({ ...again, detail: "That isn't a valid branch name" })
  const sw = await gitNet(cwd, ['switch', '-c', req.name], process.env)
  if (!sw.ok) return failed({ ...again, reason: 'other', detail: gitMessage(sw.stderr) })
  return push(cwd)
}
