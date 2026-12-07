// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { TerminalOutputPart } from '@shared/protocol'
import { isSharePath } from '@shared/share-path'
import { terminalToken } from '@shared/terminal-output'
import { agentMentionsIn } from '../../lib/user-wire'

type Span = { start: number; end: number }
type PathMark = Span & { kind: 'path'; raw: string }
export type Mark =
  | PathMark
  | (Span & { kind: 'term'; part: TerminalOutputPart })
  | (Span & { kind: 'file'; path: string })
  | (Span & { kind: 'session'; id: string; name: string })
  | (Span & { kind: 'agent'; name: string })
  | (Span & { kind: 'url'; href: string })

const TOKEN_RE = /(?<![^\s([{<"'`])(?:[#$]"[^"\n]+"|[^\s([{<"'`]\S*)/g
const QUOTED = /^[#$]"[^"\n]+"$/
const TAIL_PUNCT = /[.,;:!?)\]}>'"`]+$/
const HAS_EXT = /\.[A-Za-z0-9]{1,8}$/
const ROOTED = /^(?:\/|~[\\/]|\.{1,2}[\\/]|[A-Za-z]:[\\/])/
const URL_RE = /^[a-z][a-z0-9+.-]*:\/\//i
const WEB_RE = /^https?:\/\/[^\s/]+/i
const NO_PEERS: ReadonlyMap<string, string> = new Map()

const notLocal = (token: string): boolean => token.startsWith('\\') || isSharePath(token)

const looksLikeFile = (token: string): boolean =>
  (/[\\/]/.test(token) || /\.[A-Za-z0-9]+$/.test(token)) && !notLocal(token)

const isPath = (word: string): boolean =>
  /[\\/]/.test(word) &&
  word.length >= 3 &&
  !notLocal(word) &&
  (ROOTED.test(word) || HAS_EXT.test(word)) &&
  !URL_RE.test(word)

function tokenMark(
  token: string,
  start: number,
  peers: ReadonlyMap<string, string>,
  terminals: readonly TerminalOutputPart[]
): Mark | null {
  const quoted = QUOTED.test(token)
  const word = quoted ? token : token.replace(TAIL_PUNCT, '')
  const at = { start, end: start + word.length }
  const body = quoted ? word.slice(2, -1).trim() : word.slice(1)
  switch (word[0]) {
    case '@':
      return looksLikeFile(body) ? { ...at, kind: 'file', path: body } : null
    case '$': {
      const part = terminals.find((p) => terminalToken(p.name) === word)
      return part ? { ...at, kind: 'term', part } : null
    }
    case '#': {
      const id = peers.get(body.toLowerCase())
      if (id) return { ...at, kind: 'session', id, name: body }
    }
  }
  if (!quoted && WEB_RE.test(word)) return { ...at, kind: 'url', href: word }
  const glued = quoted ? -1 : word.search(/(?<=\()https?:\/\//i)
  if (glued > 0) return { start: start + glued, end: at.end, kind: 'url', href: word.slice(glued) }
  return !quoted && isPath(word) ? { ...at, kind: 'path', raw: word } : null
}

export function scanUserText(
  text: string,
  peers: ReadonlyMap<string, string>,
  terminals: readonly TerminalOutputPart[]
): Mark[] {
  const marks: Mark[] = agentMentionsIn(text).map((a) => ({ ...a, kind: 'agent' }))
  for (const m of text.matchAll(TOKEN_RE)) {
    const mark = tokenMark(m[0], m.index, peers, terminals)
    if (mark) marks.push(mark)
  }
  const apart: Mark[] = []
  for (const m of marks.sort((a, b) => a.start - b.start)) if (m.start >= (apart.at(-1)?.end ?? 0)) apart.push(m)
  return apart
}

export const detectPaths = (text: string): PathMark[] =>
  scanUserText(text, NO_PEERS, []).filter((m): m is PathMark => m.kind === 'path')

export function splitOnSeparators(path: string): string[] {
  return path.split(/(?<=[\\/])/)
}
