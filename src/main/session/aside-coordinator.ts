// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { ENGINE_NAME, capsOf, isClaudeSession, sessionEngine } from '@shared/engines'
import {
  asideImages,
  sessionRoot,
  type AsideAsk,
  type AsideError,
  type AsideEvent,
  type AsideLookupAnswer,
  type AsideQuestion,
  type AsideRecord,
  type AsideReply,
  type AsidesKept,
  type Session
} from '@shared/protocol'
import type { AgentRun, AsideAnswer, AsideRecordStore, AsideStream, EngineAsideSource } from '../ports'
import { ASIDE_NEEDS_LOOKUP } from '../prompts/aside'
import { LiveAsk, isAnswer, type AsideOutcome } from './aside-ask'
import type { AsideForks } from './aside-forks'
import type { AsideWebGate } from './aside-web-gate'

export interface AsideHost {
  runningRun(sessionId: string): AgentRun | undefined
  parkedRun(sessionId: string): AgentRun | undefined
  requireSession(sessionId: string): Session
  forkAside(sessionId: string, source: EngineAsideSource, ask: AsideQuestion, stream: AsideStream): Promise<AsideAnswer | null>
  emit(event: AsideEvent): void
}

export interface AsideParts {
  forks: AsideForks
  web: AsideWebGate
  records?: AsideRecordStore | undefined
}

const asideKey = (sessionId: string, asideId: string): string => `${sessionId}\n${asideId}`

export class AsideCoordinator {
  private readonly live = new Map<string, LiveAsk>()

  public constructor(
    private readonly host: AsideHost,
    private readonly parts: AsideParts
  ) {}

  public async askAside(sessionId: string, ask: AsideAsk): Promise<AsideReply | AsideError> {
    const engine = sessionEngine(this.host.requireSession(sessionId))
    if (!capsOf(engine).asides) return { error: `Side chats aren’t available on ${ENGINE_NAME[engine]} yet.` }
    const key = asideKey(sessionId, ask.asideId)
    this.live.get(key)?.replace()
    const live = new LiveAsk(sessionId, ask, (e) => this.host.emit(e), this.parts.web)
    this.live.set(key, live)
    try {
      return live.settle(await this.answer(sessionId, ask, live.stream))
    } finally {
      if (this.live.get(key) === live) this.live.delete(key)
    }
  }

  public stopAside(sessionId: string, askId: string): void {
    for (const live of this.live.values()) if (live.sessionId === sessionId && live.askId === askId) live.stop()
  }

  public answerLookup(sessionId: string, lookupId: string, answer: AsideLookupAnswer): void {
    this.parts.web.answer(sessionId, lookupId, answer)
  }

  public prepareAside(sessionId: string): void {
    if (isClaudeSession(this.host.requireSession(sessionId))) this.parts.forks.prepare(sessionId)
  }

  public releaseAside(sessionId: string): void {
    this.parts.web.decline(sessionId)
    this.parts.forks.release(sessionId)
  }

  public releaseAll(): void {
    this.parts.web.decline()
    this.parts.forks.releaseAll()
  }

  public listAsides(sessionId: string): AsidesKept {
    return this.parts.records?.list(sessionId) ?? { records: [], deletedTokens: 0 }
  }

  public saveAside(sessionId: string, record: AsideRecord): void {
    this.parts.records?.save(sessionId, record)
  }

  public deleteAside(sessionId: string, asideId: string): void {
    this.live.get(asideKey(sessionId, asideId))?.stop()
    this.parts.records?.remove(sessionId, asideId)
  }

  public onTurnStarted(sessionId: string): void {
    this.parts.forks.onTurnStarted(sessionId)
  }

  public onTurnSettled(sessionId: string): void {
    this.parts.forks.onTurnSettled(sessionId)
  }

  public dropSession(sessionId: string): void {
    for (const live of this.live.values()) if (live.sessionId === sessionId) live.replace()
    this.parts.web.dropSession(sessionId)
    this.parts.forks.dropSession(sessionId)
  }

  public dispose(): void {
    this.parts.forks.dispose()
  }

  private async answer(sessionId: string, ask: AsideAsk, stream: AsideStream): Promise<AsideOutcome> {
    const session = this.host.requireSession(sessionId)
    if (!isClaudeSession(session)) {
      const source = session.agentSessionId ? { thread: session.agentSessionId } : { cwd: sessionRoot(session) }
      return this.host.forkAside(sessionId, source, ask, stream)
    }
    const native = asideImages(ask).length
      ? undefined
      : (this.host.runningRun(sessionId) ?? (this.parts.forks.answersNow(sessionId, ask) ? undefined : this.host.parkedRun(sessionId)))
    if (native?.askSideQuestion) {
      const answer = await native.askSideQuestion(ask, stream.signal)
      if (!isAnswer(answer) || !answer.text.includes(ASIDE_NEEDS_LOOKUP)) return answer
      if (stream.signal.aborted) return null
    }
    return this.parts.forks.ask(sessionId, ask, stream)
  }
}
