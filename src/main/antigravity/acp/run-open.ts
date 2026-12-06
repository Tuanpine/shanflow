// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentEvent, PermissionMode } from '@shared/protocol'
import type { StartTurnParams } from '../../ports'
import { mediaCopier } from '../images'
import type { PromptLedger } from '../ledger'
import { workspacesOf } from '../conversation'
import { AcpNormalizer } from './normalize'
import type { AcpRunDeps, Live } from './run-deps'
import { AcpPipeline } from './run-pipeline'
import type { AcpSession, OpenRequest } from './sessions'
import { AcpStop } from './stop'
import type { SideUpdate } from './updates'

export async function openRequestOf(deps: AcpRunDeps, params: StartTurnParams, mode: PermissionMode, signal: AbortSignal): Promise<OpenRequest> {
  const specs = await deps.appTools.servers(params.sessionId, params.nextStepsOff === true, deps.crossEngine?.() === true)
  return { cwd: params.cwd, dirs: workspacesOf(params).slice(1), specs, where: deps.where, settings: deps.settings(params), mode, signal }
}

export interface LiveHost {
  readonly deps: AcpRunDeps
  readonly ended: Promise<void>
  readonly normalizer: AcpNormalizer
  cid(): string
  emit(e: AgentEvent): void
  side(update: SideUpdate): void
  running(): boolean
  forceEnd(): void
}

export function newLive(host: LiveHost, session: AcpSession): Live {
  const { deps, normalizer } = host
  const pipeline = new AcpPipeline({
    cid: () => host.cid(),
    nextIndex: session.meta.nextIndex,
    toolNames: session.profile.toolNames,
    normalizer,
    cache: deps.cache,
    record: deps.record,
    saveDir: deps.saveDir,
    emit: (e) => {
      host.emit(e)
      if (e.type === 'action.updated' && e.status !== 'running' && host.running()) host.emit({ type: 'api.requesting', sessionId: e.sessionId })
    },
    side: (u) => host.side(u)
  })
  const steps = session.takeSteps()
  if (steps && !deps.cache.get(host.cid())) deps.cache.seed(host.cid(), steps)
  deps.cache.opened(host.cid())
  const { acpSessionId: sessionId, conn, process, mcpCommands } = session
  const stopper = new AcpStop({ sessionId, conn, process, mcpCommands, ended: host.ended, forceEnd: () => host.forceEnd(), timings: deps.timings, kill: deps.kill })
  return { session, pipeline, stopper }
}

export interface NormalizerHost {
  readonly deps: AcpRunDeps
  readonly params: StartTurnParams
  readonly turnId: string
  readonly ledger: PromptLedger
  cid(): string
}

export function newNormalizer({ deps, params, turnId, ledger, cid }: NormalizerHost): AcpNormalizer {
  return new AcpNormalizer({
    sessionId: params.sessionId,
    turnId,
    cwd: params.cwd,
    commit: () => ledger.commit(),
    media: mediaCopier(deps.saveDir, cid),
    autoCompactRatio: deps.profile.autoCompactRatio
  })
}
