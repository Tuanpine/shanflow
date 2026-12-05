// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { setTimeout as sleep } from 'node:timers/promises'
import { CODEX_CLIENT_NAME } from './env'
import { classifyRpcError, ThreadBusyElsewhereError } from './errors'
import type { CodexTurnTuple } from './options'
import type { JsonValue } from './server/protocol/serde_json/JsonValue'
import type { ThreadStartParams } from './server/protocol/v2/ThreadStartParams'
import type { RpcConnection } from './server/rpc'

export interface OpenThreadRequest {
  resumeThreadId?: string | undefined
  cwd: string
  model?: string | undefined
  tuple: CodexTurnTuple
  config: Record<string, JsonValue>
  developerInstructions: string
  sessionStartSource?: 'clear' | undefined
}

export interface OpenedThread {
  threadId: string
  resolvedModel: string
  fresh: boolean
  adopted: boolean
}

const CLOSING_RETRIES = 3
const CLOSING_BACKOFF_MS = 250

export async function openThread(rpc: RpcConnection, req: OpenThreadRequest): Promise<OpenedThread> {
  if (req.resumeThreadId === undefined) return startThread(rpc, req)
  try {
    return await resumeThread(rpc, req.resumeThreadId, req)
  } catch (err) {
    const kind = classifyRpcError(err)
    if (kind === 'busy-elsewhere') throw new ThreadBusyElsewhereError()
    if (kind === 'no-rollout') return startThread(rpc, req)
    throw err
  }
}

async function startThread(rpc: RpcConnection, req: OpenThreadRequest): Promise<OpenedThread> {
  const source = req.sessionStartSource === undefined ? {} : { sessionStartSource: req.sessionStartSource }
  const { thread, model } = await rpc.request('thread/start', { ...threadParams(req), ...source })
  return { threadId: thread.id, resolvedModel: model, fresh: true, adopted: false }
}

async function resumeThread(rpc: RpcConnection, threadId: string, req: OpenThreadRequest): Promise<OpenedThread> {
  for (let retry = 0; ; retry++) {
    try {
      const { thread, model } = await rpc.request('thread/resume', { threadId, ...threadParams(req), excludeTurns: true })
      const adopted = thread.originator !== null && thread.originator !== CODEX_CLIENT_NAME
      return { threadId: thread.id, resolvedModel: model, fresh: false, adopted }
    } catch (err) {
      if (classifyRpcError(err) !== 'closing' || retry >= CLOSING_RETRIES) throw err
      await sleep(CLOSING_BACKOFF_MS)
    }
  }
}

function threadParams(req: OpenThreadRequest): ThreadStartParams {
  return {
    ...(req.model !== undefined ? { model: req.model } : {}),
    cwd: req.cwd,
    approvalPolicy: req.tuple.approvalPolicy,
    approvalsReviewer: req.tuple.approvalsReviewer,
    sandbox: req.tuple.sandbox,
    config: req.config,
    developerInstructions: req.developerInstructions
  }
}
