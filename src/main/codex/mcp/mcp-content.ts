// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { JsonValue } from '../server/protocol/serde_json/JsonValue'

type Part = Record<string, JsonValue>

const isPart = (part: JsonValue): part is Part => typeof part === 'object' && part !== null && !Array.isArray(part)

export function textParts(content: JsonValue[]): string {
  return content.map((part) => (isPart(part) && part.type === 'text' && typeof part.text === 'string' ? part.text : '')).join('')
}

export function imageParts(content: JsonValue[]): string[] {
  return content.flatMap((part) =>
    isPart(part) && part.type === 'image' && typeof part.data === 'string' && typeof part.mimeType === 'string'
      ? [`data:${part.mimeType};base64,${part.data}`]
      : []
  )
}
