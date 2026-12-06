// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ActionCard, AgentEvent } from '@shared/protocol'
import { isUserStep, ItemIds, type ItemBase, type LedgerEntry } from './item-ids'
import { answerEvents, type Seen } from './normalize-answer'
import { completionEvents, mcpOutcome, updatedEvent } from './normalize-events'
import type { ToolOutcome } from './step-cards'
import { CompactRunGate, viewOf, type StepView } from './steps'
import type { StepUpdate } from './step-types'
import { applyPlanUpdate, shownPlans } from '../transcript'

export interface NormalizerCtx {
  sessionId: string
  turnId: string
  cwd: string
  commit: () => LedgerEntry | undefined
  base?: ItemBase | undefined
  media?: ((path: string, itemId: string) => string) | undefined
}

export class AgyNormalizer {
  private readonly ids: ItemIds
  private readonly seen = new Map<string, Seen>()
  private readonly byHook = new Map<string, string>()
  private readonly gate = new CompactRunGate()
  private compactionStep: string | undefined
  private promptSeen = false
  private last: string | undefined
  public foldedPrompt: string | undefined

  public constructor(private readonly ctx: NormalizerCtx) {
    this.ids = new ItemIds(ctx.base)
  }

  public get lastItemId(): string | undefined {
    return this.last
  }

  public get base(): ItemBase | undefined {
    return this.ids.base
  }

  public continueFrom(base: ItemBase): void {
    this.ids.continueFrom(base)
  }

  public itemIdOfHook(hookStepId: string): string | undefined {
    return this.byHook.get(hookStepId)
  }

  public get compactionItemId(): string | undefined {
    return this.compactionStep
  }

  public openCards(): string[] {
    return [...this.seen.values()].flatMap((s) => (s.card && !s.settled ? [s.itemId] : []))
  }

  public step(u: StepUpdate): AgentEvent[] {
    const user = isUserStep(u) && !this.seen.has(u.id) ? this.user(u) : []
    const state = this.stateOf(u)
    const view = this.gate.pass(u, viewOf(u, state.itemId, { cwd: this.ctx.cwd }))
    return [...user, ...this.route(u, view, state)]
  }

  public settle(): AgentEvent[] {
    const events: AgentEvent[] = []
    for (const s of this.seen.values()) {
      if (!s.card || s.settled) continue
      s.settled = true
      events.push(this.updated(s.itemId, { status: 'error', resultLabel: 'interrupted' }))
    }
    return events
  }

  private user(u: StepUpdate): AgentEvent[] {
    const entry = this.ctx.commit()
    const anchor = this.ids.rebase(u, entry)
    if (entry?.kind !== 'steer') {
      this.promptSeen = true
      return []
    }
    if (!this.promptSeen || !entry.clientMsgId) return []
    this.foldedPrompt = anchor
    return [{ type: 'steer.folded', sessionId: this.ctx.sessionId, clientMsgId: entry.clientMsgId, promptId: anchor }]
  }

  private stateOf(u: StepUpdate): Seen {
    let state = this.seen.get(u.id)
    if (!state) {
      state = { itemId: this.ids.id(u), streamed: '', thinking: '' }
      this.seen.set(u.id, state)
    }
    if (u.hookStepId) this.byHook.set(u.hookStepId, state.itemId)
    return state
  }

  private route(u: StepUpdate, view: StepView, state: Seen): AgentEvent[] {
    switch (view.kind) {
      case 'answer':
        return this.answer(u, state)
      case 'tool':
        return this.tool(u, view.card, view.outcome, state)
      case 'plan':
        return this.plan(view.args, view.ok, state)
      case 'compaction':
        this.compactionStep = state.itemId
        return []
      default:
        return []
    }
  }

  private answer(u: StepUpdate, state: Seen): AgentEvent[] {
    const events = answerEvents(u, state, { sessionId: this.ctx.sessionId, turnId: this.ctx.turnId })
    if (events.some((e) => e.type === 'assistant.delta')) this.last = state.itemId
    return events
  }

  private tool(u: StepUpdate, card: ActionCard, outcome: ToolOutcome | undefined, state: Seen): AgentEvent[] {
    const events: AgentEvent[] = []
    if (!state.settled && state.card?.tool !== card.tool) {
      if (!state.card) this.last = state.itemId
      state.card = card
      events.push({ type: 'action.started', sessionId: this.ctx.sessionId, action: card })
    }
    if (!outcome || state.settled) return events
    return [...events, ...this.complete(u, state, outcome)]
  }

  private plan(args: Record<string, unknown>, ok: boolean, state: Seen): AgentEvent[] {
    if (!ok || state.settled) return []
    state.settled = true
    const { sessionId } = this.ctx
    const { steps } = applyPlanUpdate(shownPlans.get(sessionId), args)
    if (!steps) return []
    shownPlans.set(sessionId, steps)
    return [{ type: 'plan.updated', sessionId, steps }]
  }

  private complete(u: StepUpdate, state: Seen, outcome: ToolOutcome): AgentEvent[] {
    state.settled = true
    const done = u.tool ? mcpOutcome(u.tool, state.itemId, outcome) : outcome
    return completionEvents(this.ctx.sessionId, state.itemId, done, this.ctx.media)
  }

  private updated(actionId: string, o: Pick<ToolOutcome, 'status' | 'resultLabel'>): AgentEvent {
    return updatedEvent(this.ctx.sessionId, actionId, o)
  }
}
