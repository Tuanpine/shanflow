// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ModelId } from '@shared/protocol'
import { logger } from '../platform/logger'
import { userMcpOff } from './cross-agent'
import type { CodexModelCatalog } from './models'
import { clampEffort, threadConfig } from './options'
import { failClosedReply } from './server-requests'
import type { ServerNotification } from './server/protocol/ServerNotification'
import type { RpcConnection } from './server/rpc'
import type { ThreadListener, ThreadRouter } from './thread-router'
import { Deferred } from './waiters'

const log = logger('codex/session-title')

const TITLE_WAIT_MS = 60_000
const PROMPT_CHARS = 2000
const TITLE_CHARS = 80
const TITLE_WORDS = 10

const INSTRUCTIONS = 'You write titles. Reply with the title only.'
const titleInput = (prompt: string): string =>
  `Generate a title for this message. Keep it concise: 6 words at most, in the message's language.\n\n<message>\n${prompt.slice(0, PROMPT_CHARS)}\n</message>`

export interface SessionTitleDeps {
  rpc(): Promise<RpcConnection>
  router: Pick<ThreadRouter, 'attach' | 'forget'>
  catalog: CodexModelCatalog
}

export interface TitleAsk {
  sessionId: string
  cwd: string
  model: ModelId
  prompt: string
}

export class CodexSessionTitles {
  public constructor(private readonly deps: SessionTitleDeps) {}

  public async title(ask: TitleAsk): Promise<string | null> {
    const reply = new TitleReply()
    let threadId: string | undefined
    let rpc: RpcConnection | undefined
    try {
      rpc = await this.deps.rpc()
      const { catalog } = this.deps
      const model = catalog.unlisted(ask.model) ? undefined : catalog.wireSlugFor(ask.model)
      const { thread } = await rpc.request('thread/start', {
        cwd: ask.cwd,
        ephemeral: true,
        approvalPolicy: 'never',
        sandbox: 'read-only',
        baseInstructions: INSTRUCTIONS,
        ...(model ? { model } : {}),
        config: { ...threadConfig(ask.cwd, []), ...(await userMcpOff(rpc, ask.cwd)) }
      })
      threadId = thread.id
      const detach = this.deps.router.attach(thread.id, reply)
      reply.onSettled(() => {
        detach()
        this.deps.router.forget(thread.id)
      })
      const input = [{ type: 'text' as const, text: titleInput(ask.prompt), text_elements: [] }]
      const effort = clampEffort('low', model ? catalog.effortsFor(ask.model) : undefined)
      await rpc.request('turn/start', { threadId: thread.id, input, effort })
      const answer = await reply.done.within(TITLE_WAIT_MS, null)
      if (answer === null) log.info(`[${ask.sessionId.slice(0, 8)}] no session title: ${reply.why ?? `no reply in ${TITLE_WAIT_MS / 1000}s`}`)
      return cleanTitle(answer)
    } catch (err) {
      log.info(`[${ask.sessionId.slice(0, 8)}] session title failed: ${err instanceof Error ? err.message : String(err)}`)
      return null
    } finally {
      if (rpc && threadId) void rpc.request('thread/unsubscribe', { threadId }).catch(() => undefined)
      reply.settle(null)
    }
  }

  public async name(threadId: string, title: string): Promise<void> {
    const rpc = await this.deps.rpc()
    await rpc.request('thread/name/set', { threadId, name: title }).catch((err: unknown) => {
      log.info(`thread/name/set ${threadId} failed: ${err instanceof Error ? err.message : String(err)}`)
    })
  }
}

export function cleanTitle(text: string | null): string | null {
  const line = text?.split('\n').map((l) => l.trim()).find(Boolean)
  const title = line?.replace(/^["'“‘`*#\s]+|["'”’`*\s.]+$/g, '').slice(0, TITLE_CHARS).trim()
  if (!title || title.split(/\s+/).length > TITLE_WORDS) return null
  return title
}

class TitleReply implements ThreadListener {
  public readonly done = new Deferred<string | null>()
  public why: string | undefined
  private answer: string | null = null
  private settled = false
  private readonly onEnd: Array<() => void> = []

  public onNotification(n: ServerNotification): void {
    if (n.method === 'item/completed' && n.params.item.type === 'agentMessage') this.answer = n.params.item.text
    else if (n.method === 'turn/completed') {
      const { status, error } = n.params.turn
      if (status !== 'completed') this.why = `turn ${status}${error ? `: ${error.message}` : ''}`
      this.settle(status === 'completed' ? this.answer : null)
    }
  }

  public onServerRequest(req: Parameters<ThreadListener['onServerRequest']>[0]): ReturnType<ThreadListener['onServerRequest']> {
    return Promise.resolve(failClosedReply(req))
  }

  public onServerLost(err: Error): void {
    this.why = err.message
    this.settle(null)
  }

  public onSettled(release: () => void): void {
    this.onEnd.push(release)
  }

  public settle(title: string | null): void {
    if (this.settled) return
    this.settled = true
    this.done.resolve(title)
    for (const release of this.onEnd.splice(0)) release()
  }
}
