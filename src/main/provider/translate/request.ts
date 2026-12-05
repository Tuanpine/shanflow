// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type {
  AnthropicContentBlock,
  AnthropicImageBlock,
  AnthropicRequest,
  AnthropicTextBlock,
  AnthropicToolResultBlock,
  AnthropicToolUseBlock,
  OpenAiContentPart,
  OpenAiMessage,
  OpenAiRequest,
  OpenAiToolCall
} from './wire'

export interface RequestMapOptions {
  model: string
  maxTokensParam: 'max_completion_tokens' | 'max_tokens'
}

export function anthropicToOpenAiRequest(a: AnthropicRequest, opts: RequestMapOptions): OpenAiRequest {
  const messages: OpenAiMessage[] = []

  const systemText = flattenSystem(a.system)
  if (systemText) messages.push({ role: 'system', content: systemText })

  for (const m of a.messages) {
    if (m.role === 'assistant') {
      messages.push(...mapAssistantMessage(blocksOf(m.content)))
    } else {
      messages.push(...mapUserMessage(blocksOf(m.content)))
    }
  }

  const req: OpenAiRequest = { model: opts.model, messages }
  req[opts.maxTokensParam] = a.max_tokens
  if (a.temperature !== undefined) req.temperature = a.temperature
  if (a.top_p !== undefined) req.top_p = a.top_p
  if (a.stop_sequences?.length) req.stop = a.stop_sequences
  if (a.stream) {
    req.stream = true
    req.stream_options = { include_usage: true }
  }
  if (a.tools?.length) {
    req.tools = a.tools.map((t) => ({
      type: 'function',
      function: {
        name: t.name,
        ...(t.description ? { description: t.description } : {}),
        parameters: pruneSchema(t.input_schema)
      }
    }))
  }
  const choice = mapToolChoice(a.tool_choice)
  if (choice) req.tool_choice = choice
  const effort = reasoningEffortFrom(a.thinking)
  if (effort) req.reasoning_effort = effort
  return req
}

export function reasoningEffortFrom(
  thinking: AnthropicRequest['thinking']
): OpenAiRequest['reasoning_effort'] {
  if (thinking?.type !== 'enabled') return undefined
  const budget = thinking.budget_tokens ?? 0
  return budget > 0 && budget < 8_000 ? 'low' : budget < 24_000 ? 'medium' : 'high'
}

function flattenSystem(system: AnthropicRequest['system']): string {
  if (!system) return ''
  if (typeof system === 'string') return system
  return system.map((b) => b.text).join('\n')
}

function blocksOf(content: string | AnthropicContentBlock[]): AnthropicContentBlock[] {
  return typeof content === 'string' ? [{ type: 'text', text: content }] : content
}

function mapAssistantMessage(blocks: AnthropicContentBlock[]): OpenAiMessage[] {
  const texts: string[] = []
  const toolCalls: OpenAiToolCall[] = []
  for (const b of blocks) {
    if (b.type === 'text') texts.push((b as AnthropicTextBlock).text)
    else if (b.type === 'tool_use') {
      const t = b as AnthropicToolUseBlock
      toolCalls.push({
        id: t.id,
        type: 'function',
        function: { name: t.name, arguments: JSON.stringify(t.input ?? {}) }
      })
    }
  }
  const msg: OpenAiMessage = { role: 'assistant', content: texts.length ? texts.join('') : null }
  if (toolCalls.length) msg.tool_calls = toolCalls
  return [msg]
}

function mapUserMessage(blocks: AnthropicContentBlock[]): OpenAiMessage[] {
  const out: OpenAiMessage[] = []
  const parts: OpenAiContentPart[] = []
  for (const b of blocks) {
    if (b.type === 'tool_result') {
      const r = b as AnthropicToolResultBlock
      out.push({ role: 'tool', tool_call_id: r.tool_use_id, content: toolResultText(r) })
    } else if (b.type === 'text') {
      parts.push({ type: 'text', text: (b as AnthropicTextBlock).text })
    } else if (b.type === 'image') {
      const img = b as AnthropicImageBlock
      const url =
        img.source.type === 'base64'
          ? `data:${img.source.media_type};base64,${img.source.data}`
          : img.source.url
      parts.push({ type: 'image_url', image_url: { url } })
    }
  }
  if (parts.length) {
    const onlyText = parts.every((p) => p.type === 'text')
    out.push({
      role: 'user',
      content: onlyText ? parts.map((p) => (p as { text: string }).text).join('') : parts
    })
  }
  return out
}

function toolResultText(r: AnthropicToolResultBlock): string {
  const body =
    typeof r.content === 'string'
      ? r.content
      : (r.content ?? [])
          .map((b) => (b.type === 'text' ? b.text : '[image]'))
          .join('\n')
  return r.is_error && !/^error/i.test(body) ? `Error: ${body}` : body
}

function pruneSchema(schema: Record<string, unknown>): Record<string, unknown> {
  const { $schema: _drop, ...rest } = schema
  return rest
}

function mapToolChoice(c: AnthropicRequest['tool_choice']): OpenAiRequest['tool_choice'] {
  switch (c?.type) {
    case 'any':
      return 'required'
    case 'tool':
      return { type: 'function', function: { name: c.name } }
    case 'none':
      return 'none'
    case 'auto':
      return 'auto'
    default:
      return undefined
  }
}
