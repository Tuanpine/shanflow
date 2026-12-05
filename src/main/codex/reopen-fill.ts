// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { codexThreadId } from '@shared/codex'
import type { UsageSnapshot } from '@shared/protocol'
import type { TurnWorkStore } from './m3-seams'
import type { RpcConnection } from './server/rpc'

export async function reopenFill(
  rpc: () => Promise<RpcConnection>,
  work: TurnWorkStore | undefined,
  agentSessionId: string
): Promise<UsageSnapshot | null> {
  const last = Object.values(work?.read(agentSessionId) ?? {})
    .filter((r) => r.status === undefined)
    .at(-1)
  if (last?.contextTokens === undefined) return null
  const threadId = codexThreadId(agentSessionId)
  const newest = await (await rpc()).request('thread/turns/list', { threadId, sortDirection: 'desc', limit: 1, itemsView: 'notLoaded' })
  if (newest.data[0]?.id !== last.codexTurnId) return null
  return {
    contextTokens: last.contextTokens,
    ...(last.contextWindow !== undefined && { contextWindow: last.contextWindow }),
    ...(last.threadTokens !== undefined && { tokens: last.threadTokens })
  }
}
