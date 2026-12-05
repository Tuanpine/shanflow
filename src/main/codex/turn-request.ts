// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { randomUUID } from 'node:crypto'
import { setTimeout as sleep } from 'node:timers/promises'
import { logger } from '../platform/logger'
import type { ActiveTurns } from './active-turns'
import { classifyRpcError, ImplicitSteerError } from './errors'
import { TERMINAL_WAIT_MS } from './run-hosts'
import type { RpcConnection } from './server/rpc'
import type { CodexServerHandle } from './server/supervisor'
import { interruptTurn } from './stop'

export interface StartHost {
  stopped(): boolean
  ended(): boolean
  bind(threadId: string, handle: CodexServerHandle): void
}

export interface CodexTurnRequest {
  host: StartHost
  handle: CodexServerHandle
  threadId: string
  sessionId: string
  activeTurns: ActiveTurns
}

export type SendTurn = (clientUserMessageId: string | undefined) => Promise<string>

const TURN_END_POLL_MS = 100

const log = logger('codex/open')

export async function requestTurn(req: CodexTurnRequest, send: SendTurn): Promise<string | undefined> {
  const prior = await settlePrior(req)
  if (req.host.stopped() || req.host.ended()) return undefined
  const clientId = prior === undefined ? undefined : randomUUID()
  const turnId = await requestOnce(req, () => send(clientId))
  if (prior !== undefined && turnId === prior) throw new ImplicitSteerError(prior)
  return turnId
}

async function settlePrior({ activeTurns, threadId, handle, sessionId }: CodexTurnRequest): Promise<string | undefined> {
  const prior = activeTurns.of(threadId)
  if (prior === undefined) return undefined
  const fate = await activeTurns.settle(threadId, prior, TERMINAL_WAIT_MS)
  if (fate !== 'live') return fate === 'compact' ? prior : undefined
  log.warn(`[${sessionId.slice(0, 8)}] turn ${prior} still runs on thread ${threadId}: interrupting it before the next turn`)
  await interruptTurn(handle.rpc, { threadId, turnId: prior })
  return (await activeTurns.ended(threadId, prior, TERMINAL_WAIT_MS)) ? undefined : prior
}

async function requestOnce(req: CodexTurnRequest, send: () => Promise<string>): Promise<string | undefined> {
  const { host, handle, threadId } = req
  const end = nextTurnEnd(handle.rpc, threadId)
  try {
    return await send()
  } catch (err) {
    if (classifyRpcError(err) !== 'compacting') throw err
    log.info(`[${req.sessionId.slice(0, 8)}] a compact turn holds thread ${threadId}; the turn waits for its end`)
    await end.wait(host)
    return host.stopped() || host.ended() ? undefined : await send()
  } finally {
    end.dispose()
  }
}

function nextTurnEnd(rpc: RpcConnection, threadId: string): { wait(host: StartHost): Promise<void>; dispose(): void } {
  let ended = false
  const dispose = rpc.onNotification((n) => {
    if (n.method === 'turn/completed' && n.params.threadId === threadId) ended = true
  })
  const wait = async (host: StartHost): Promise<void> => {
    while (!ended && !host.stopped() && !host.ended()) await sleep(TURN_END_POLL_MS)
  }
  return { wait, dispose }
}
