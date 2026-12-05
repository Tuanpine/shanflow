// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { IBufferRange, ILink, ILinkHandler, ILinkProvider, Terminal } from '@xterm/xterm'

const URL_RE = /https?:\/\/[^\s"'<>`]+/g
const TRAILING = /[.,;:!?)\]}]+$/

export function openLink(_e: MouseEvent, uri: string): void {
  if (/^https?:\/\//i.test(uri)) window.open(uri, '_blank')
}

export const linkHandler: ILinkHandler = { activate: openLink }

export function findUrls(text: string): { url: string; start: number }[] {
  return [...text.matchAll(URL_RE)].map((m) => ({ url: m[0].replace(TRAILING, ''), start: m.index }))
}

export function urlLinkProvider(term: Terminal): ILinkProvider {
  return {
    provideLinks: (y, callback) => {
      const buffer = term.buffer.active
      let top = y - 1
      while (top > 0 && buffer.getLine(top)?.isWrapped) top--
      let bottom = y - 1
      while (buffer.getLine(bottom + 1)?.isWrapped) bottom++
      let text = ''
      for (let row = top; row <= bottom; row++) text += buffer.getLine(row)?.translateToString(row === bottom) ?? ''
      const cols = term.cols
      const at = (i: number): { x: number; y: number } => ({ x: (i % cols) + 1, y: top + Math.floor(i / cols) + 1 })
      const links: ILink[] = findUrls(text).map(({ url, start }) => {
        const range: IBufferRange = { start: at(start), end: at(start + url.length - 1) }
        return { range, text: url, activate: openLink }
      })
      callback(links.filter((l) => l.range.start.y <= y && l.range.end.y >= y))
    }
  }
}
