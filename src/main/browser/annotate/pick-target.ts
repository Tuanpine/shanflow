// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { INTERACTIVE } from '../cdp/ax-format'

export interface ChainNode {
  tag: string
  role: string
  ignored?: boolean
}

const INLINE = new Set(['span', 'b', 'i', 'em', 'strong', 'small', 'code', 'mark', 'abbr', 'sub', 'sup', 'u', 's', 'font'])
const NO_ELEMENT = new Set(['html', 'body'])
const REACH = 6

const isText = (n: ChainNode): boolean => n.tag === '#text' || n.tag === '' || n.tag.startsWith('::')

export function pickTarget(chain: readonly ChainNode[]): number | null {
  const start = chain[0] && isText(chain[0]) ? 1 : 0
  const near = chain.slice(start, start + REACH).findIndex((c) => !c.ignored && INTERACTIVE.has(c.role))
  if (near >= 0) return start + near
  let i = start
  while (i < chain.length && INLINE.has(chain[i]!.tag)) i++
  const at = chain[i]
  return at && !NO_ELEMENT.has(at.tag) && !isText(at) ? i : null
}
