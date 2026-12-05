// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { existsSync, readFileSync, writeFileSync } from 'fs'
import type { FrameContentBlock, TranscriptFrame } from './transcript-frame'
import { transcriptPath } from './transcript-read'

const IMG_B64_MAX = 6_990_000

export function repairTranscript(projectPath: string, agentSessionId: string): number {
  const file = transcriptPath(projectPath, agentSessionId)
  if (!existsSync(file)) return 0
  let raw: string
  try {
    raw = readFileSync(file, 'utf8')
  } catch {
    return 0
  }
  let fixed = 0
  const out = raw.split('\n').map((line) => {
    if (!line.trim()) return line
    let obj: TranscriptFrame
    try {
      obj = JSON.parse(line)
    } catch {
      return line
    }
    const message = obj?.message
    const content = message?.content
    if (message && (obj.type === 'user' || obj.type === 'assistant') && Array.isArray(content)) {
      const next: FrameContentBlock[] = []
      let changed = false
      for (const b of content) {
        if (b?.type === 'text' && typeof b.text === 'string' && b.text.trim() === '') {
          changed = true
        } else if (
          b?.type === 'image' &&
          b.source?.type === 'base64' &&
          typeof b.source.data === 'string' &&
          b.source.data.length > IMG_B64_MAX
        ) {
          changed = true
          next.push({ type: 'text', text: '[large image removed]' })
        } else {
          next.push(b)
        }
      }
      if (changed) {
        message.content = next.length ? next : [{ type: 'text', text: '[message cleared]' }]
        fixed++
        return JSON.stringify(obj)
      }
    }
    return line
  })
  if (fixed > 0) {
    writeFileSync(`${file}.bak`, raw)
    writeFileSync(file, out.join('\n'))
  }
  return fixed
}
