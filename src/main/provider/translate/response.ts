// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type {
  AnthropicErrorBody,
  AnthropicResponse,
  AnthropicStopReason,
  AnthropicTextBlock,
  AnthropicToolUseBlock,
  OpenAiErrorBody,
  OpenAiFinishReason,
  OpenAiResponse
} from './wire'

export function stopReasonFrom(finish: OpenAiFinishReason | null | undefined): AnthropicStopReason {
  switch (finish) {
    case 'length':
      return 'max_tokens'
    case 'tool_calls':
      return 'tool_use'
    case 'content_filter':
      return 'refusal'
    default:
      return 'end_turn'
  }
}

export function openAiToAnthropicResponse(o: OpenAiResponse, model: string): AnthropicResponse {
  const choice = o.choices?.[0]
  const content: Array<AnthropicTextBlock | AnthropicToolUseBlock> = []
  const text = choice?.message?.content ?? choice?.message?.refusal
  if (text) content.push({ type: 'text', text })
  for (const tc of choice?.message?.tool_calls ?? []) {
    content.push({
      type: 'tool_use',
      id: tc.id,
      name: tc.function.name,
      input: parseArgs(tc.function.arguments)
    })
  }
  return {
    id: o.id ? `msg_${o.id}` : `msg_${Date.now().toString(36)}`,
    type: 'message',
    role: 'assistant',
    model,
    content,
    stop_reason: stopReasonFrom(choice?.finish_reason),
    stop_sequence: null,
    usage: {
      input_tokens: o.usage?.prompt_tokens ?? 0,
      output_tokens: o.usage?.completion_tokens ?? 0
    }
  }
}

export function parseArgs(args: string | undefined): unknown {
  if (!args) return {}
  try {
    return JSON.parse(args)
  } catch {
    return {}
  }
}

export function anthropicErrorBody(status: number, message: string): AnthropicErrorBody {
  const type =
    status === 400
      ? 'invalid_request_error'
      : status === 401
        ? 'authentication_error'
        : status === 403
          ? 'permission_error'
          : status === 404
            ? 'not_found_error'
            : status === 429
              ? 'rate_limit_error'
              : status === 529
                ? 'overloaded_error'
                : 'api_error'
  return { type: 'error', error: { type, message } }
}

export function openAiErrorMessage(body: string): string {
  try {
    const parsed = JSON.parse(body) as OpenAiErrorBody
    return parsed.error?.message ?? body.slice(0, 500)
  } catch {
    return body.slice(0, 500)
  }
}
