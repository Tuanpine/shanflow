// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentEvent, FailureKind, ReplayedWork } from '@shared/protocol'
import type { TurnEnd, TurnStatusReporter } from '../ports'
import type { AccountGate } from './account'
import { authRejected } from './auth-facts'
import { cardsToSettle, interruptedCards } from './card-settlement'
import { failureNotice, turnErrorCopy } from './errors'
import type { LiveNormalizer } from './normalize'
import type { Turn } from './server/protocol/v2/Turn'

export interface OutcomeHost {
  readonly sessionId: string
  readonly turnId: string
  readonly normalizer: LiveNormalizer
  readonly status: TurnStatusReporter
  readonly account: AccountGate
  serverVersion(): string | undefined
  emit(e: AgentEvent): void
  onInterruptedPartial(itemId: string, text: string): void
}

interface TerminalCtx {
  sessionId: string
  turnId: string
  settle: string[]
  serverVersion: string | undefined
  anchor: string | undefined
}

interface TerminalOutcome {
  events: AgentEvent[]
  end: TurnEnd
  signedOut: boolean
}

const anchored = (anchor: string | undefined): { checkpointUuid?: string } => (anchor === undefined ? {} : { checkpointUuid: anchor })

export class TurnOutcomes {
  private anchorId: string | undefined

  public constructor(private readonly host: OutcomeHost) {}

  public get anchor(): string | undefined {
    return this.anchorId
  }

  public anchorAt(codexTurnId: string): void {
    this.anchorId ??= codexTurnId
  }

  public turnEnded(turn: Turn, work: ReplayedWork | undefined): TurnEnd {
    const { sessionId, turnId, normalizer, status } = this.host
    if (turn.status === 'interrupted') this.recordPartial()
    const serverVersion = this.host.serverVersion()
    const settle = cardsToSettle(turn.status, normalizer)
    const outcome = terminalOutcome(turn, { sessionId, turnId, settle, serverVersion, anchor: this.anchorId })
    for (const e of outcome.events) this.host.emit(e)
    const promptId = normalizer.foldedPrompt ?? this.anchorId
    if (work && promptId !== undefined) this.host.emit({ type: 'turn.work', sessionId, turnId, work, promptId })
    if (outcome.signedOut) this.host.account.invalidate(true)
    if (outcome.end.end === 'completed' || outcome.end.end === 'interrupted') status.turnSettled('idle')
    return outcome.end
  }

  public completed(): void {
    this.host.emit({ type: 'turn.completed', sessionId: this.host.sessionId, turnId: this.host.turnId })
    this.host.status.turnSettled('idle')
  }

  public fail(message: string, failure: FailureKind = 'other'): TurnEnd {
    const { sessionId, turnId, normalizer } = this.host
    for (const e of interruptedCards(sessionId, cardsToSettle('failed', normalizer))) this.host.emit(e)
    this.host.emit({ type: 'turn.error', sessionId, turnId, message, failure, ...anchored(this.anchorId) })
    return { end: 'failed', message }
  }

  private recordPartial(): void {
    const partial = this.host.normalizer.streamingPartial()
    if (partial?.text.trim()) this.host.onInterruptedPartial(partial.itemId, partial.text)
  }
}

function terminalOutcome(turn: Turn, ctx: TerminalCtx): TerminalOutcome {
  if (turn.status === 'failed') return failedOutcome(turn, ctx)
  const { sessionId, turnId } = ctx
  const interrupted = turn.status === 'interrupted'
  const terminal: AgentEvent = {
    type: interrupted ? 'turn.interrupted' : 'turn.completed',
    sessionId,
    turnId,
    ...anchored(ctx.anchor)
  }
  const end: TurnEnd = { end: interrupted ? 'interrupted' : 'completed' }
  return { events: [...interruptedCards(sessionId, ctx.settle), terminal], end, signedOut: false }
}

function failedOutcome({ id, error }: Turn, ctx: TerminalCtx): TerminalOutcome {
  const info = error?.codexErrorInfo
  const planLimit = info === 'usageLimitExceeded'
  const { failure, message } = failureNotice(turnErrorCopy(error), ctx.serverVersion)
  const terminal: AgentEvent = {
    type: 'turn.error',
    sessionId: ctx.sessionId,
    turnId: ctx.turnId,
    message,
    failure,
    itemId: `${id}:error`,
    ...anchored(ctx.anchor),
    ...(planLimit ? { planLimit: true as const } : {})
  }
  return {
    events: [...interruptedCards(ctx.sessionId, ctx.settle), terminal],
    end: { end: planLimit ? 'planLimit' : 'failed', message },
    signedOut: authRejected(info)
  }
}
