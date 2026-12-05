// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { FrameContentBlock, TranscriptFrame } from './transcript-frame'

const NOTE_CAP = 2000
const RESULT_CAP = 4000

export interface ImporterTurn {
  at: number
  bytes: number
  summary: boolean
}

interface Part {
  text: string
  result: boolean
}

const capped = (s: string, n: number): string => {
  const chars = Array.from(s)
  return chars.length <= n ? s : `${chars.slice(0, n - 3).join('')}...`
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

function inputLines(input: unknown): string[] {
  if (!isRecord(input)) return input === undefined ? [] : [`input: ${capped(JSON.stringify(input), NOTE_CAP)}`]
  const file = typeof input.file_path === 'string' ? input.file_path : input.file
  const lines = [
    ...(typeof input.description === 'string' ? [`description: ${input.description}`] : []),
    ...(typeof input.command === 'string' ? [`command: ${input.command}`] : []),
    ...(typeof file === 'string' ? [`file: ${file}`] : [])
  ]
  return lines.length ? lines : [`input: ${capped(JSON.stringify(input), NOTE_CAP)}`]
}

function resultText(content: unknown): string {
  if (typeof content === 'string') return content
  if (!Array.isArray(content)) return ''
  return content.flatMap((c: unknown) => (isRecord(c) && typeof c.text === 'string' && c.text ? [c.text] : [])).join('\n')
}

function part(b: FrameContentBlock): Part | undefined {
  switch (b.type) {
    case 'text':
      return b.text ? { text: b.text, result: false } : undefined
    case 'tool_use':
      return { text: [`[external_agent_tool_call: ${b.name ?? 'unknown'}]`, ...inputLines(b.input), '[/external_agent_tool_call]'].join('\n'), result: false }
    case 'tool_result': {
      const label = b.is_error === true ? '[external_agent_tool_result: error]' : '[external_agent_tool_result]'
      const text = resultText(b.content)
      return { text: [label, ...(text ? [capped(text, RESULT_CAP)] : []), '[/external_agent_tool_result]'].join('\n'), result: true }
    }
    case 'thinking':
    case undefined:
      return undefined
    default:
      return { text: `[external unsupported block: ${b.type}]`, result: false }
  }
}

function message(f: TranscriptFrame): { text: string; user: boolean } | undefined {
  if ((f.type !== 'user' && f.type !== 'assistant') || f.isMeta === true || f.isSidechain === true) return undefined
  const content = f.message?.content
  if (typeof content === 'string') return content.trim() ? { text: content, user: f.type === 'user' } : undefined
  if (!Array.isArray(content)) return undefined
  const parts = content.flatMap((b) => {
    const p = isRecord(b) ? part(b) : undefined
    return p ? [p] : []
  })
  const text = parts.flatMap((p) => (p.text.trim() ? [p.text] : [])).join('\n\n')
  return text ? { text, user: f.type === 'user' && !parts.every((p) => p.result) } : undefined
}

export function importerTurns(frames: readonly TranscriptFrame[]): ImporterTurn[] {
  const turns: ImporterTurn[] = []
  frames.forEach((f, at) => {
    const m = message(f)
    if (!m) return
    if (m.user) turns.push({ at, bytes: 0, summary: f.isCompactSummary === true })
    const turn = turns.at(-1)
    if (turn) turn.bytes += Buffer.byteLength(m.text, 'utf8')
  })
  return turns
}

export const tokensOf = (bytes: number): number => Math.ceil(bytes / 4)

export function frameBytes(f: TranscriptFrame): number {
  const m = message(f)
  return m ? Buffer.byteLength(m.text, 'utf8') : 0
}

export function importerTokens(frames: readonly TranscriptFrame[]): number {
  return tokensOf(importerTurns(frames).reduce((n, t) => n + t.bytes, 0))
}
