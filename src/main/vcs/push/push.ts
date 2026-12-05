// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { logger } from '../../platform/logger'
import type { PushOutcome } from '../../ports/vcs-service'
import { diagnose, preflightFailure, type Tried } from './diagnose'
import { NET_TIMEOUT_MS, gitNet, netEnv } from './net-env'
import { isPushFailure, pushTarget, type PushTarget } from './target'

const vlog = logger('vcs')

export async function push(cwd: string): Promise<PushOutcome> {
  const target = await pushTarget(cwd)
  if (isPushFailure(target)) {
    vlog.info(`push.failed ${target.reason}`)
    return { kind: 'failed', failure: await preflightFailure(cwd, target) }
  }
  return pushWith(cwd, target, await netEnv(cwd))
}

export interface PushWithOpts {
  preArgs?: string[]
  tried?: Tried
}

export async function pushWith(
  cwd: string,
  target: PushTarget,
  env: NodeJS.ProcessEnv,
  opts: PushWithOpts = {}
): Promise<PushOutcome> {
  const args = [...(opts.preArgs ?? []), 'push', ...(target.upstream ? [] : ['-u']), target.remote, target.branch]
  const r = await gitNet(cwd, args, env, { timeoutMs: NET_TIMEOUT_MS })
  if (r.ok) return { kind: 'ok' }
  const failure = await diagnose(cwd, target, r.stderr, opts.tried)
  vlog.info(`push.failed ${failure.reason}`)
  return { kind: 'failed', failure }
}
