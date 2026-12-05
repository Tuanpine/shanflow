// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { TerminalExcerpt, TerminalOutputPart } from './protocol'

const OPEN = '<terminal-output'
const CLOSE = '</terminal-output>'
const ESCAPED_CLOSE = '<\\/terminal-output>'
const NO_OUTPUT = '(no output yet)'
const CUT = 'The last part'
export const MAX_LINES = 200
export const MAX_CHARS = 16_000

const ESCAPES = /\x1b\[[0-?]*[ -/]*[@-~]|\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)?|\x1b[^[\]]/g
const CONTROLS = /[\x00-\x08\x0b-\x1f\x7f]/g

const settled = (line: string): string => line.split('\r').filter(Boolean).at(-1) ?? ''

export function excerptTerminal(raw: string): TerminalExcerpt {
  const lines = raw.replace(ESCAPES, '').replace(/\r\n/g, '\n').split('\n').map((l) => settled(l).replace(CONTROLS, '').trimEnd())
  while (lines.length && !lines.at(-1)) lines.pop()
  while (lines.length && !lines[0]) lines.shift()
  if (!lines.length) return { text: '', cut: false }
  const tail = lines.slice(-MAX_LINES)
  let from = tail.length
  let size = -1
  while (from > 0 && size + 1 + tail[from - 1]!.length <= MAX_CHARS) size += 1 + tail[--from]!.length
  if (from === tail.length) return { text: tail.at(-1)!.slice(-MAX_CHARS), cut: true }
  return { text: tail.slice(from).join('\n'), cut: from > 0 || tail.length < lines.length }
}

export const terminalToken = (name: string): string =>
  /[\s"]/.test(name) ? `$"${name.replace(/"/g, '')}"` : `$${name}`

const attr = (s: string): string => s.replace(/["\n]/g, "'")

function block(p: TerminalOutputPart): string {
  const head = `${OPEN} name="${attr(p.name)}"${p.cwd ? ` folder="${attr(p.cwd)}"` : ''}>`
  const tok = terminalToken(p.name)
  if (!p.excerpt) return `${head}\nThe terminal ${tok} was closed before this message was sent; no output is attached.\n${CLOSE}`
  const { text, cut } = p.excerpt
  const what = cut
    ? `${CUT} of the output of the terminal ${tok}, as of send; earlier output is not included.`
    : `The output of the terminal ${tok}, as of send.`
  const body = text ? text.replaceAll(CLOSE, ESCAPED_CLOSE) : NO_OUTPUT
  return `${head}\n${what}\n${body}\n${CLOSE}`
}

export function withTerminalOutput(text: string, parts: TerminalOutputPart[]): string {
  if (!parts.length) return text
  const blocks = parts.map(block).join('\n\n')
  return text ? `${text}\n\n${blocks}` : blocks
}

const BLOCK = /\n*<terminal-output name="([^"\n]*)"(?: folder="([^"\n]*)")?>\n([^\n]*)\n(?:([\s\S]*?)\n)??<\/terminal-output>/g

function partOf(name: string, folder: string | undefined, label: string, body: string | undefined): TerminalOutputPart {
  const part: TerminalOutputPart = folder ? { name, cwd: folder } : { name }
  if (body === undefined) return part
  const text = body === NO_OUTPUT ? '' : body.replaceAll(ESCAPED_CLOSE, CLOSE)
  return { ...part, excerpt: { text, cut: label.startsWith(CUT) } }
}

export function splitTerminalOutput(text: string): { text: string; terminalOutput?: TerminalOutputPart[] } {
  if (!text.includes(OPEN)) return { text }
  const terminalOutput = [...text.matchAll(BLOCK)].map(([, name, folder, label, body]) =>
    partOf(name ?? '', folder, label ?? '', body)
  )
  if (!terminalOutput.length) return { text }
  return { text: text.replace(BLOCK, '').trimEnd(), terminalOutput }
}

export const stripTerminalOutput = (text: string): string => splitTerminalOutput(text).text
