// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { decodeImageSlots, decodePastes, decodeQuotes, imageSlotsAt } from '../../lib/user-wire'

export type UserToken =
  | { k: 'image'; src: string; name: string; size?: number | undefined }
  | { k: 'paste'; text: string }
  | { k: 'quote'; text: string }

const mark = (i: number): string => `\uE000${i}\uE001`
const MARK_RE = /\uE000(\d+)\uE001/

const PASTE_FOLD_LINES = 24
const NAMED = /\.\w+$/

export function foldTokens(
  text: string,
  images: string[],
  sizes: Record<string, number> = {}
): { text: string; tokens: UserToken[] } {
  const tokens: UserToken[] = []
  const take = (t: UserToken): string => mark(tokens.push(t) - 1)
  const pasted = decodePastes(text, (body, fence) =>
    body.split('\n').length > PASTE_FOLD_LINES ? take({ k: 'paste', text: body }) : fence
  )
  const quoted = decodeQuotes(pasted, (body) => take({ k: 'quote', text: body }))
  const slots = imageSlotsAt(quoted)
  const n = Math.min(slots.length, images.length)
  const paired = new Map(slots.slice(slots.length - n).map((at, i) => [at, images[images.length - n + i] as string]))
  const out = decodeImageSlots(quoted, (slot, at, written) => {
    const src = paired.get(at)
    const name = NAMED.test(slot) ? slot : 'image'
    return src ? take({ k: 'image', src, name, size: sizes[slot] }) : written
  })
  return { text: out, tokens }
}

export const splitAtTokens = (text: string): (string | number)[] =>
  text.split(MARK_RE).map((p, i) => (i % 2 ? Number(p) : p))

export const loneToken = (run: string): number | null => {
  const m = /^\uE000(\d+)\uE001$/.exec(run)
  return m ? Number(m[1]) : null
}
