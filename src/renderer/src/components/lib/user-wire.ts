// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export type WirePiece = string | { k: 'quote' | 'paste'; text: string } | { k: 'image'; slot: string }

const AGENT_NAME = '([A-Za-z0-9](?:[A-Za-z0-9_-]*[A-Za-z0-9])?)'
const AT_AGENT_RE = new RegExp(`@agent-${AGENT_NAME}`, 'g')
const AGENT_RE = new RegExp(`Use the ${AGENT_NAME} agent:`, 'g')
const QUOTE_RE = /(^|\n\n)"""\n([\s\S]*?)\n"""(?=\n\n|$)/g
const PASTE_RE = /(?:^|\n)```\n([\s\S]*?)\n```(?:(?=\n\n"""\n)|\n|$)/g
const IMAGE_SLOT_RE = /\[([^[\]\n]+\.(?:png|jpe?g|gif|webp|bmp|tiff?|heic|avif)|\d+×\d+|image\/[\w.+-]+)\]/gi

const agentLine = (name: string): string => `Use the ${name} agent:`

export const encodeAgentMentions = (text: string): string =>
  text.replace(AT_AGENT_RE, (_m, name: string) => agentLine(name))

export const agentMentionsIn = (wire: string): { start: number; end: number; name: string }[] =>
  [...wire.matchAll(AGENT_RE)].map((m) => ({ start: m.index, end: m.index + m[0].length, name: m[1] as string }))

export function encodeWire(pieces: readonly WirePiece[]): string {
  let out = ''
  let afterQuote = false
  for (const p of pieces) {
    if (typeof p === 'string') {
      const words = afterQuote ? p.trimStart() : p
      if (words) afterQuote = false
      out += words
      continue
    }
    afterQuote = p.k === 'quote'
    if (p.k === 'quote') out = `${out.trim() ? `${out.trimEnd()}\n\n` : ''}"""\n${p.text}\n"""\n\n`
    else out += p.k === 'image' ? `[${p.slot}]` : `\n\`\`\`\n${p.text}\n\`\`\`\n`
  }
  return afterQuote ? out.trimEnd() : out
}

export const decodeQuotes = (wire: string, take: (body: string) => string): string =>
  wire.replace(QUOTE_RE, (_m, lead: string, body: string) => lead + take(body))

export const decodePastes = (wire: string, take: (body: string, fence: string) => string): string =>
  wire.replace(PASTE_RE, (fence, body: string) => take(body, fence))

export const imageSlotsAt = (wire: string): number[] => [...wire.matchAll(IMAGE_SLOT_RE)].map((m) => m.index)

export const decodeImageSlots = (wire: string, take: (slot: string, at: number, written: string) => string): string =>
  wire.replace(IMAGE_SLOT_RE, (written, slot: string, at: number) => take(slot, at, written))

const IMG_REF_RE = /\[Image:\s*source:\s*([^\]]+?)\s*\]/g

export function splitImageRefs(text: string): { paths: string[]; rest: string } {
  const paths: string[] = []
  let m: RegExpExecArray | null
  IMG_REF_RE.lastIndex = 0
  while ((m = IMG_REF_RE.exec(text))) if (m[1]) paths.push(m[1])
  return { paths, rest: text.replace(IMG_REF_RE, '').trim() }
}
