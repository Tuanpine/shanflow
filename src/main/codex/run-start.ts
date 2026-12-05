// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { isCodexAgentSessionId } from '@shared/codex'
import type { AgentEvent } from '@shared/protocol'
import { bareCommand } from '@shared/slash-commands'
import type { StartTurnParams } from '../ports'
import type { ActiveTurns } from './active-turns'
import { classifyRpcError } from './errors'
import { TURN_ID_WAIT_MS } from './run-hosts'
import type { RpcConnection } from './server/rpc'
import type { ThreadOpener } from './thread-open'
import type { TurnOutcomes } from './codex-turn-outcomes'
import type { StartHost } from './turn-request'
import { Deferred } from './waiters'

export type RunStartKind = 'turn' | 'compact' | 'clear'

export interface RunStart {
  readonly params: Pick<StartTurnParams, 'sessionId' | 'prompt' | 'resume'>
  readonly opener: Pick<ThreadOpener, 'startTurn' | 'ready' | 'readyFresh' | 'adoptedFold'>
  readonly outcomes: Pick<TurnOutcomes, 'anchorAt' | 'completed'>
  readonly activeTurns: ActiveTurns
  emit(e: AgentEvent): void
}

export function runStartKind(prompt: string): RunStartKind {
  return bareCommand(prompt) ?? 'turn'
}

export async function startRun(run: RunStart, host: StartHost): Promise<string | undefined | null> {
  switch (runStartKind(run.params.prompt)) {
    case 'turn':
      return promptRun(run, host)
    case 'compact':
      return compactRun(run, host)
    case 'clear':
      return clearRun(run, host)
  }
}

export async function startCompactTurn(rpc: RpcConnection, threadId: string, host: StartHost, activeTurns: ActiveTurns): Promise<string | undefined> {
  if (host.stopped() || host.ended()) return undefined
  const started = new Deferred<string | undefined>()
  const dispose = rpc.onNotification((n) => {
    if (n.method === 'turn/started' && n.params.threadId === threadId) started.resolve(n.params.turn.id)
  })
  try {
    await rpc.request('thread/compact/start', { threadId })
    const turnId = await started.within(TURN_ID_WAIT_MS, undefined)
    if (turnId !== undefined) activeTurns.markCompact(threadId, turnId)
    return turnId
  } finally {
    dispose()
  }
}

async function promptRun(run: RunStart, host: StartHost): Promise<string | undefined> {
  const turnId = await run.opener.startTurn(host)
  if (turnId !== undefined && !run.opener.adoptedFold()) run.outcomes.anchorAt(turnId)
  return turnId
}

async function compactRun(run: RunStart, host: StartHost): Promise<string | undefined | null> {
  const { resume } = run.params
  if (resume === undefined || !isCodexAgentSessionId(resume)) return skipCompact(run)
  const ready = await run.opener.ready(host)
  if (!ready) return undefined
  if (!(await hasTurn(ready.handle.rpc, ready.threadId))) return skipCompact(run)
  const turnId = await startCompactTurn(ready.handle.rpc, ready.threadId, host, run.activeTurns)
  if (turnId === undefined && !host.stopped() && !host.ended()) throw new Error('the compact turn didn’t start')
  return turnId
}

function skipCompact(run: RunStart): null {
  run.emit({ type: 'compaction.ended', sessionId: run.params.sessionId, result: 'skipped' })
  run.outcomes.completed()
  return null
}

async function hasTurn(rpc: RpcConnection, threadId: string): Promise<boolean> {
  try {
    const page = await rpc.request('thread/turns/list', { threadId, itemsView: 'notLoaded', sortDirection: 'desc', limit: 1 })
    return page.data.length > 0
  } catch (err) {
    if (classifyRpcError(err) === 'not-materialized') return false
    throw err
  }
}

async function clearRun(run: RunStart, host: StartHost): Promise<undefined | null> {
  if (!(await run.opener.readyFresh(host))) return undefined
  run.emit({ type: 'conversation.reset', sessionId: run.params.sessionId })
  run.outcomes.completed()
  return null
}
