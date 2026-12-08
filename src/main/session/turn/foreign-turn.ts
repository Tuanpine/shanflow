// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { codexAgentSessionId } from '@shared/codex'
import type { ForeignTurn, SessionStore } from '../../ports'
import type { TurnEngine } from './turn-engine'

export class ForeignTurnAttach {
  public constructor(
    private readonly store: Pick<SessionStore, 'findByAgentSessionId'>,
    private readonly engine: Pick<TurnEngine, 'attachTurn'>
  ) {}

  public attach({ threadId, turnId }: ForeignTurn): boolean {
    const session = this.store.findByAgentSessionId(codexAgentSessionId(threadId))
    return session !== undefined && this.engine.attachTurn(session.id, turnId)
  }
}
