// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AnthropicStopReason, OpenAiStreamChunk, OpenAiUsage } from './wire'
import { parseArgs, stopReasonFrom } from './response'

export class OpenAiToAnthropicStream {
  private started = false
  private nextIndex = 0
  private textIndex: number | null = null
  private toolIndex = new Map<number, number>()
  private seenTools = new Set<number>()
  private openTool: number | null = null
  private openToolOi: number | null = null
  private stopReason: AnthropicStopReason | null = null
  private usage: OpenAiUsage | null = null
  private outputChars = 0
  private buffer = ''

  constructor(
    private model: string,
    private write: (frame: string) => void
  ) {}

  push(chunk: string): void {
    this.buffer += chunk
    let nl: number
    while ((nl = this.buffer.indexOf('\n')) !== -1) {
      const line = this.buffer.slice(0, nl).replace(/\r$/, '')
      this.buffer = this.buffer.slice(nl + 1)
      if (!line.startsWith('data:')) continue
      const data = line.slice(5).trim()
      if (!data || data === '[DONE]') continue
      try {
        this.handleChunk(JSON.parse(data) as OpenAiStreamChunk)
      } catch {
      }
    }
  }

  end(): void {
    this.ensureStarted()
    this.closeOpenBlocks()
    this.event('message_delta', {
      type: 'message_delta',
      delta: { stop_reason: this.stopReason ?? 'end_turn', stop_sequence: null },
      usage: {
        output_tokens: this.usage?.completion_tokens ?? Math.ceil(this.outputChars / 4),
        ...(this.usage?.prompt_tokens !== undefined ? { input_tokens: this.usage.prompt_tokens } : {})
      }
    })
    this.event('message_stop', { type: 'message_stop' })
  }

  private handleChunk(c: OpenAiStreamChunk): void {
    this.ensureStarted(c)
    if (c.usage) this.usage = c.usage
    const choice = c.choices?.[0]
    if (!choice) return
    const delta = choice.delta
    const text = delta?.content ?? delta?.refusal
    if (text) {
      this.openText()
      this.outputChars += text.length
      this.event('content_block_delta', {
        type: 'content_block_delta',
        index: this.textIndex,
        delta: { type: 'text_delta', text }
      })
    }
    for (const tc of delta?.tool_calls ?? []) {
      const oi = tc.index ?? 0
      let idx = this.toolIndex.get(oi)
      if (idx === undefined) {
        if (this.seenTools.has(oi)) continue
        this.closeOpenBlocks()
        idx = this.nextIndex++
        this.toolIndex.set(oi, idx)
        this.seenTools.add(oi)
        this.openTool = idx
        this.openToolOi = oi
        this.event('content_block_start', {
          type: 'content_block_start',
          index: idx,
          content_block: {
            type: 'tool_use',
            id: tc.id ?? `toolu_${idx}`,
            name: tc.function?.name ?? '',
            input: {}
          }
        })
      }
      const args = tc.function?.arguments
      if (args) {
        this.outputChars += args.length
        this.event('content_block_delta', {
          type: 'content_block_delta',
          index: idx,
          delta: { type: 'input_json_delta', partial_json: args }
        })
      }
    }
    if (choice.finish_reason) {
      this.stopReason = stopReasonFrom(choice.finish_reason)
      this.closeOpenBlocks()
    }
  }

  private ensureStarted(c?: OpenAiStreamChunk): void {
    if (this.started) return
    this.started = true
    this.event('message_start', {
      type: 'message_start',
      message: {
        id: c?.id ? `msg_${c.id}` : `msg_stream_${Date.now().toString(36)}`,
        type: 'message',
        role: 'assistant',
        model: this.model,
        content: [],
        stop_reason: null,
        stop_sequence: null,
        usage: { input_tokens: 0, output_tokens: 0 }
      }
    })
  }

  private openText(): void {
    if (this.textIndex !== null) return
    this.closeOpenBlocks()
    this.textIndex = this.nextIndex++
    this.event('content_block_start', {
      type: 'content_block_start',
      index: this.textIndex,
      content_block: { type: 'text', text: '' }
    })
  }

  private closeOpenBlocks(): void {
    if (this.textIndex !== null) {
      this.event('content_block_stop', { type: 'content_block_stop', index: this.textIndex })
      this.textIndex = null
    }
    if (this.openTool !== null) {
      this.event('content_block_stop', { type: 'content_block_stop', index: this.openTool })
      if (this.openToolOi !== null) this.toolIndex.delete(this.openToolOi)
      this.openTool = null
      this.openToolOi = null
    }
  }

  private event(name: string, payload: unknown): void {
    this.write(`event: ${name}\ndata: ${JSON.stringify(payload)}\n\n`)
  }
}
