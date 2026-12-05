// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentEvent } from '@shared/protocol'
import { logger } from '../platform/logger'
import { CardSettlement, interruptedCards } from './card-settlement'
import { cardsFor, completionsFor } from './cards'
import { CommandOutputs } from './command-output'
import type { CommandOutputSink } from './m3-seams'
import { completionEvents } from './normalize-events'
import type { ServerNotification } from './server/protocol/ServerNotification'
import type { ThreadItem } from './server/protocol/v2/ThreadItem'
import type { Turn } from './server/protocol/v2/Turn'

export interface ChildItemsCtx {
  sessionId: string
  turnId: string
  cwd: string
  childThreadId: string
}

const TOOL_ITEMS: ReadonlySet<ThreadItem['type']> = new Set(['commandExecution', 'fileChange', 'mcpToolCall', 'webSearch'])

const log = logger('codex/subagents')

export const isToolItem = (item: ThreadItem): boolean => TOOL_ITEMS.has(item.type)

export class ChildItems {
  private readonly cards = new CardSettlement()
  private answer: string | undefined
  private toolUses = 0
  private lastTool: string | undefined

  public constructor(
    private readonly ctx: ChildItemsCtx,
    private readonly outputs: CommandOutputSink = new CommandOutputs(ctx.sessionId)
  ) {}

  public accept(n: ServerNotification, latched: boolean): AgentEvent[] {
    switch (n.method) {
      case 'item/started':
        return this.onStarted(n.params.item, n.params.startedAtMs, latched)
      case 'item/commandExecution/outputDelta':
        return latched || !this.cards.isOpen(n.params.itemId) ? [] : this.outputs.delta(n.params.itemId, n.params.delta)
      case 'item/fileChange/patchUpdated':
        return this.startCards({ type: 'fileChange', id: n.params.itemId, changes: n.params.changes, status: 'inProgress' }, latched)
      case 'item/completed':
        return this.completed(n.params.item, latched)
      default:
        return []
    }
  }

  public openCards(): string[] {
    return this.cards.openCards()
  }

  public settle(status: Turn['status']): AgentEvent[] {
    const ids = this.cards.settle(status)
    for (const id of ids) this.outputs.settled(id)
    return interruptedCards(this.ctx.sessionId, ids)
  }

  public lastAnswer(): string | undefined {
    return this.answer
  }

  public toolStats(): { toolUses: number; lastToolName?: string | undefined } {
    return { toolUses: this.toolUses, ...(this.lastTool !== undefined ? { lastToolName: this.lastTool } : {}) }
  }

  private onStarted(item: ThreadItem, startedAtMs: number, latched: boolean): AgentEvent[] {
    if (item.type === 'webSearch' || !isToolItem(item)) return []
    const cards = this.startCards(item, latched)
    if (item.type !== 'commandExecution' || !cards.length) return cards
    return [...cards, ...this.outputs.clock(item.id, startedAtMs, this.ctx.childThreadId)]
  }

  private completed(item: ThreadItem, latched: boolean): AgentEvent[] {
    switch (item.type) {
      case 'agentMessage':
        return this.text(item.text, latched)
      case 'reasoning':
        return this.thinking(item.id, item.summary.join('\n\n'), latched)
      case 'webSearch':
        this.countTool(item)
        return this.startCards(item, latched, 'done')
      case 'commandExecution':
      case 'fileChange':
      case 'mcpToolCall':
        this.countTool(item)
        return [...this.startCards(item, latched), ...this.completeCards(item)]
      default:
        log.debug(`child ${this.ctx.childThreadId}: ${item.type} is not mapped`)
        return []
    }
  }

  private text(text: string, latched: boolean): AgentEvent[] {
    if (latched || !text) return []
    this.answer = text
    return [{ type: 'subagent.text', sessionId: this.ctx.sessionId, parentId: this.ctx.childThreadId, text }]
  }

  private thinking(itemId: string, text: string, latched: boolean): AgentEvent[] {
    if (latched || !text) return []
    const { sessionId, turnId, childThreadId: parentId } = this.ctx
    return [{ type: 'thinking', sessionId, turnId, text, parentId, itemId }]
  }

  private countTool(item: ThreadItem): void {
    const tool = cardsFor(item, this.ctx.cwd)[0]?.tool
    if (tool === undefined) return
    this.toolUses += 1
    this.lastTool = tool
  }

  private startCards(item: ThreadItem, latched: boolean, status: 'running' | 'done' = 'running'): AgentEvent[] {
    if (latched) return []
    const fresh = this.cards.fresh(cardsFor(item, this.ctx.cwd), status)
    const parentId = this.ctx.childThreadId
    return fresh.map((card) => ({ type: 'action.started', sessionId: this.ctx.sessionId, action: { ...card, status, parentId } }))
  }

  private completeCards(item: ThreadItem): AgentEvent[] {
    return completionsFor(item, this.ctx.cwd).flatMap((completion) => {
      this.cards.completed(completion)
      this.outputs.settled(completion.actionId)
      return completionEvents(this.ctx.sessionId, completion)
    })
  }
}
