// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { randomUUID } from 'node:crypto'
import type { PromptImage } from '@shared/protocol'
import { logger } from '../platform/logger'
import type { PushPromptParams, SteerStopVerdict } from '../ports'
import type { SteerHost, SteerPort } from './features'
import { userInput } from './options'
import { skillInputs } from './palette/skill-input'
import { REQUEST_TIMEOUT, RpcError, SERVER_GONE } from './server/rpc'

export type SteerRefusal = 'stopped' | 'not-started' | 'parent-ended' | 'not-steerable' | 'turn-ended' | 'transport'

export class SteerRefusedError extends Error {
  public constructor(
    public readonly reason: SteerRefusal,
    detail: string
  ) {
    super(`Codex did not take the steer (${reason}): ${detail}`)
    this.name = 'SteerRefusedError'
  }
}

interface Steer {
  readonly clientMsgId: string
  readonly wireId: string
  readonly text: string
  readonly images: PromptImage[] | undefined
  claimed: boolean
  folded: boolean
}

const log = logger('codex/steer')

export class SteerController implements SteerPort {
  private readonly live = new Map<string, Steer>()
  private readonly claimedWireIds = new Set<string>()
  private readonly refusedWireIds = new Map<string, SteerRefusal>()
  private chain: Promise<void> = Promise.resolve()
  private closed = false

  public constructor(private readonly host: SteerHost) {}

  public push(p: PushPromptParams): Promise<void> {
    if (this.closed || !this.host.steerable()) return Promise.reject(this.refusal('stopped', 'the run is ending'))
    const steer: Steer = {
      clientMsgId: p.clientMsgId ?? randomUUID(),
      wireId: randomUUID(),
      text: p.prompt,
      images: p.images,
      claimed: false,
      folded: false
    }
    this.live.set(steer.wireId, steer)
    const sent = this.chain.then(() => this.send(steer))
    this.chain = sent.catch(() => undefined)
    return sent
  }

  public folded(clientId: string | null): string | undefined {
    if (clientId === null) return undefined
    const steer = this.live.get(clientId)
    if (!steer) {
      const refused = this.refusedWireIds.get(clientId)
      if (this.claimedWireIds.has(clientId)) log.warn(`${this.tag()} steer folded after it was returned to the queue`)
      else if (refused) log.warn(`${this.tag()} steer folded after it was refused (${refused}) — it may run twice`)
      return undefined
    }
    steer.folded = true
    this.live.delete(clientId)
    return steer.clientMsgId
  }

  public recoverOnStop(): SteerStopVerdict[] {
    return this.claimAll()
  }

  public returnUnfolded(): SteerStopVerdict[] {
    const returned = this.claimAll()
    for (const s of returned)
      this.host.emit({ type: 'steer.returned', sessionId: this.host.sessionId, clientMsgId: s.clientMsgId })
    return returned
  }

  private claimAll(): SteerStopVerdict[] {
    this.closed = true
    const all = [...this.live.values()]
    this.live.clear()
    for (const s of all) {
      s.claimed = true
      this.claimedWireIds.add(s.wireId)
    }
    return all.map((s) => ({
      clientMsgId: s.clientMsgId,
      text: s.text,
      recovered: true,
      ...(s.images?.length ? { images: s.images } : {})
    }))
  }

  private async send(steer: Steer): Promise<void> {
    const turnId = await this.host.codexTurnId()
    if (steer.claimed) return
    const threadId = this.host.threadId()
    const server = this.host.server()
    if (turnId === undefined || threadId === undefined || !server)
      return this.refuse(steer, 'not-started', 'turn/start never answered')
    if (this.closed || !this.host.steerable())
      return this.refuse(steer, this.closed ? 'stopped' : 'parent-ended', 'the turn is ending')
    try {
      await server.rpc.request('turn/steer', {
        threadId,
        expectedTurnId: turnId,
        clientUserMessageId: steer.wireId,
        input: [...userInput(steer.text, steer.images), ...(await skillInputs(server.rpc, this.host.cwd, steer.text))]
      })
    } catch (err) {
      if (steer.claimed || steer.folded) return
      return this.refuse(steer, refusalOf(err), err instanceof Error ? err.message : String(err))
    }
  }

  private refuse(steer: Steer, reason: SteerRefusal, detail: string): never {
    this.live.delete(steer.wireId)
    this.refusedWireIds.set(steer.wireId, reason)
    throw this.refusal(reason, detail)
  }

  private refusal(reason: SteerRefusal, detail: string): SteerRefusedError {
    log.info(`${this.tag()} steer refused (${reason}: ${detail}) — returned to the queue`)
    return new SteerRefusedError(reason, detail)
  }

  private tag(): string {
    return `[${this.host.sessionId.slice(0, 8)}]`
  }
}

export function refusalOf(err: unknown): SteerRefusal {
  if (!(err instanceof RpcError) || err.code === SERVER_GONE || err.code === REQUEST_TIMEOUT) return 'transport'
  const data = err.data
  const info = typeof data === 'object' && data !== null && 'codexErrorInfo' in data ? data.codexErrorInfo : undefined
  return typeof info === 'object' && info !== null && 'activeTurnNotSteerable' in info ? 'not-steerable' : 'turn-ended'
}
