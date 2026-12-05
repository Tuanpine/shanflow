// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js'
import type { AppToolReply } from './ports/app-tool-host'

export function toolResult(reply: string | AppToolReply): CallToolResult {
  if (typeof reply === 'string') return { content: [{ type: 'text', text: reply }] }
  const images = (reply.images ?? []).map((image) => ({ type: 'image' as const, data: image.data, mimeType: image.mimeType }))
  const content = [{ type: 'text' as const, text: reply.text }, ...images]
  return reply.error === undefined ? { content } : { content, isError: true, _meta: { errorClass: reply.error } }
}
