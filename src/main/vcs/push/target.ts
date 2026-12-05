// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { PushFailure } from '@shared/protocol'
import { gitRead } from './net-env'

export interface PushTarget {
  branch: string
  remote: string
  url: string
  hasPushUrl: boolean
  upstream: boolean
}

export const isPushFailure = (t: PushTarget | PushFailure): t is PushFailure => 'reason' in t

const config = (cwd: string, key: string): Promise<string | null> => gitRead(cwd, ['config', '--get', key])

export async function pushTarget(cwd: string): Promise<PushTarget | PushFailure> {
  const branch = await gitRead(cwd, ['symbolic-ref', '--short', '-q', 'HEAD'])
  if (!branch) return { reason: 'detached', fixes: [], remote: 'origin' }
  const [own, pushRemote, pushDefault, merge] = await Promise.all([
    config(cwd, `branch.${branch}.remote`),
    config(cwd, `branch.${branch}.pushRemote`),
    config(cwd, 'remote.pushDefault'),
    config(cwd, `branch.${branch}.merge`)
  ])
  const tracked = own && own !== '.' ? own : null
  const remote = pushRemote || pushDefault || tracked || 'origin'
  const remotes = ((await gitRead(cwd, ['remote'])) ?? '').split('\n').map((s) => s.trim())
  if (!remotes.includes(remote)) return { reason: 'no-remote', fixes: [], remote }
  const [url, pushUrl, upstream] = await Promise.all([
    gitRead(cwd, ['remote', 'get-url', '--push', remote]),
    config(cwd, `remote.${remote}.pushurl`),
    gitRead(cwd, ['rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{u}'])
  ])
  const sameName = merge?.replace(/^refs\/heads\//, '') === branch
  const keeps = upstream != null && tracked != null && (remote !== tracked || sameName)
  return { branch, remote, url: url ?? '', hasPushUrl: !!pushUrl, upstream: keeps }
}
