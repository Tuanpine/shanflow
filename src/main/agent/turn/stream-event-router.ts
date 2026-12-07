// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { SdkMessage, SdkStreamEvent } from '../messages'
import type { StartTurnParams } from '../types'
import type { ActionTracker } from './actions'
import type { ContextMeter } from './context-meter'
import type { GenerationTracker } from './generations'
import { ThinkingAccumulator, type ThinkingBlock } from './thinking-accumulator'
import { blockItemId } from '../../transcript/item-ids'
import { steerFolded } from './steer-registry'

export interface StreamDeps {
  emit: StartTurnParams['emit']
  sessionId: string
  generations: Pick<
    GenerationTracker,
    'currentTurnId' | 'adoptSelfStartedTurn' | 'markHeadStreamed' | 'markHeadProduced'
  >
  meter: Pick<ContextMeter, 'commitMessage' | 'setCurMsgTokens' | 'outputTokens'>
  actions: Pick<ActionTracker, 'onToolStart' | 'onToolInput'>
  markFirstToken: () => void
  isLive: () => boolean
  reopen: () => void
}

export class StreamEventRouter {
  private text = ''
  private messageId = ''
  private thinkingId = ''
  private readonly openToolBlocks = new Map<number, string>()
  private readonly thinking = new ThinkingAccumulator()

  public constructor(private readonly deps: StreamDeps) {}

  public partial(): { id: string; text: string } {
    return { id: this.messageId, text: this.text }
  }

  public thinkingItemId(): string | undefined {
    return this.thinkingId || undefined
  }

  public route(msg: SdkMessage): void {
    if ((msg as { parent_tool_use_id?: string | null }).parent_tool_use_id) return
    const ev = msg.event
    if (!ev) return
    this.markHeadStreamedOnFirstFrame(ev)
    if (ev.type === 'content_block_start') this.deps.generations.markHeadProduced()
    if (ev.type === 'content_block_delta') this.deps.markFirstToken()
    if (ev.type === 'content_block_delta' && ev.delta?.type === 'text_delta' && typeof ev.delta.text === 'string')
      this.streamText(ev.delta.text, this.itemId(ev))
    this.handleContentBlock(ev)
    if (ev.type === 'message_start') this.startMessage(ev)
    else if (ev.type === 'message_delta' && ev.usage?.output_tokens != null) this.countTokens(ev.usage.output_tokens)
  }

  public settleThinking(): ThinkingBlock[] {
    const banked = this.thinking.settleOpenBlock()
    if (banked) this.emitBankedThinking(banked)
    const blocks = [...this.thinking.blocks()]
    this.thinking.clearBanked()
    return blocks
  }

  private markHeadStreamedOnFirstFrame(ev: SdkStreamEvent): void {
    if (ev.type !== 'message_start' && ev.type !== 'content_block_start' && ev.type !== 'content_block_delta') return
    if (this.deps.generations.adoptSelfStartedTurn(ev.type === 'message_start', this.deps.isLive())) this.deps.reopen()
    const folded = this.deps.generations.markHeadStreamed()
    if (folded) this.deps.emit(steerFolded(this.deps.sessionId, folded))
  }

  private itemId(ev: SdkStreamEvent): string {
    return blockItemId(this.messageId, ev.index ?? 0)
  }

  private streamText(text: string, itemId: string): void {
    if (this.deps.isLive())
      this.deps.emit({
        type: 'assistant.delta',
        sessionId: this.deps.sessionId,
        turnId: this.deps.generations.currentTurnId(),
        text,
        itemId
      })
    this.text += text
  }

  private startMessage(ev: SdkStreamEvent): void {
    this.deps.meter.commitMessage(ev.message?.usage?.output_tokens ?? 0)
    this.messageId = ev.message?.id ?? ''
    this.thinkingId = ''
    this.text = ''
    this.thinking.reset()
    this.openToolBlocks.clear()
  }

  private countTokens(outputTokens: number): void {
    this.deps.meter.setCurMsgTokens(outputTokens)
    if (!this.deps.isLive()) return
    const { sessionId, generations, meter } = this.deps
    this.deps.emit({ type: 'tokens', sessionId, turnId: generations.currentTurnId(), tokens: meter.outputTokens() })
  }

  private handleContentBlock(ev: SdkStreamEvent): void {
    const cb = ev.content_block?.type
    if (ev.type === 'content_block_start' && cb === 'thinking') {
      this.thinkingId = this.itemId(ev)
      return this.thinking.open()
    }
    if (ev.type === 'content_block_start' && cb === 'tool_use') return this.openToolBlock(ev)
    const delta = ev.type === 'content_block_delta' ? ev.delta?.type : undefined
    if (delta === 'thinking_delta' && typeof ev.delta?.thinking === 'string')
      return this.streamThinking(ev.delta.thinking, this.itemId(ev))
    if (delta === 'input_json_delta') return this.streamToolInput(ev)
    if (ev.type === 'content_block_stop') this.closeContentBlock(ev)
  }

  private streamThinking(text: string, itemId: string): void {
    this.thinking.delta(text)
    if (!this.deps.isLive()) return
    const { sessionId, generations } = this.deps
    this.deps.emit({ type: 'thinking.delta', sessionId, turnId: generations.currentTurnId(), text, itemId })
  }

  private closeContentBlock(ev: SdkStreamEvent): void {
    const banked = this.thinking.close()
    if (banked) this.emitBankedThinking(banked)
    if (typeof ev.index === 'number') this.openToolBlocks.delete(ev.index)
  }

  private emitBankedThinking(block: ThinkingBlock): void {
    if (!block.text.trim() || !this.deps.isLive()) return
    this.deps.emit({
      type: 'thinking',
      sessionId: this.deps.sessionId,
      turnId: this.deps.generations.currentTurnId(),
      text: block.text,
      itemId: this.thinkingId,
      ...(block.ms > 0 ? { durationMs: block.ms } : {})
    })
  }

  private openToolBlock(ev: SdkStreamEvent): void {
    const id = ev.content_block?.id
    const name = ev.content_block?.name
    if (!this.deps.isLive() || typeof ev.index !== 'number' || !id || !name) return
    this.openToolBlocks.set(ev.index, id)
    this.deps.actions.onToolStart(name, id)
  }

  private streamToolInput(ev: SdkStreamEvent): void {
    const chunk = ev.delta?.partial_json
    if (!this.deps.isLive() || typeof ev.index !== 'number' || typeof chunk !== 'string') return
    const id = this.openToolBlocks.get(ev.index)
    if (id) this.deps.actions.onToolInput(id, chunk)
  }
}
