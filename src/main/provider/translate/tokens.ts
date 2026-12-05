// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AnthropicRequest } from './wire'

const CHARS_PER_TOKEN = 4
const PER_MESSAGE_OVERHEAD = 5
const PER_TOOL_OVERHEAD = 12

export function estimateInputTokens(req: Pick<AnthropicRequest, 'system' | 'messages' | 'tools'>): number {
  let chars = 0
  let overhead = 0
  if (req.system) {
    chars += typeof req.system === 'string' ? req.system.length : textLen(req.system as unknown as Array<Record<string, unknown>>)
  }
  for (const m of req.messages ?? []) {
    overhead += PER_MESSAGE_OVERHEAD
    chars += typeof m.content === 'string' ? m.content.length : textLen(m.content as unknown as Array<Record<string, unknown>>)
  }
  for (const t of req.tools ?? []) {
    overhead += PER_TOOL_OVERHEAD
    chars += t.name.length + (t.description?.length ?? 0) + JSON.stringify(t.input_schema ?? {}).length
  }
  return Math.max(1, Math.ceil(chars / CHARS_PER_TOKEN) + overhead)
}

function textLen(blocks: Array<Record<string, unknown>>): number {
  let n = 0
  for (const b of blocks) {
    if (typeof b.text === 'string') n += b.text.length
    if (b.type === 'tool_use') n += JSON.stringify(b.input ?? {}).length + 20
    if (b.type === 'tool_result') {
      const c = b.content
      n += typeof c === 'string' ? c.length : Array.isArray(c) ? textLen(c as Array<Record<string, unknown>>) : 0
    }
    if (b.type === 'image') n += 4 * 750
    if (typeof b.thinking === 'string') n += b.thinking.length
  }
  return n
}
