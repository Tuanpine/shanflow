// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { Fragment, type ReactNode } from 'react'
import type { TerminalOutputPart } from '@shared/protocol'
import type { ComposerBlock, ComposerDoc, DocSeg } from '../../../store/types'
import { RefBox, TermBox, composedToken } from './composedTokens'
import { PathRef } from './FileRef'
import { renderUserText, SessionMention, useMentionPeers, useResolvedPaths } from './renderUserText'
import { SentTermRef } from './SentTermRef'
import { UserQuote } from './UserQuote'
import { openBlock } from './FoldedToken'
import { frefTarget } from '../../composer/folder-name'

type Piece = { text: string } | { seg: DocSeg }

interface Ctx {
  blocks: ReadonlyMap<string, ComposerBlock>
  resolved: Record<string, string>
  peers: Map<string, string>
  terminals: TerminalOutputPart[]
}

const wordsOf = (seg: DocSeg): string | null =>
  seg.k === 'text' ? seg.text : seg.k === 'hash' && seg.typed ? `#${seg.name}` : null

const quoteOf = (p: Piece[], blocks: Ctx['blocks']): ComposerBlock | undefined => {
  const seg = p.length === 1 && p[0] && 'seg' in p[0] ? p[0].seg : null
  const b = seg?.k === 'ref' ? blocks.get(seg.id) : undefined
  return b?.kind === 'quote' ? b : undefined
}

function paragraphs(segs: readonly DocSeg[], blocks: Ctx['blocks']): Piece[][] {
  let cur: Piece[] = []
  const paras = [cur]
  let afterQuote = false
  const addText = (raw: string): void => {
    const text = afterQuote ? raw.trimStart() : raw
    if (text) afterQuote = false
    const last = cur.at(-1)
    if (last && 'text' in last) last.text += text
    else if (text) cur.push({ text })
  }
  for (const seg of segs) {
    const words = wordsOf(seg)
    if (words === null) {
      const quote = quoteOf([{ seg }], blocks)
      const last = cur.at(-1)
      if (quote && last && 'text' in last) last.text = last.text.trimEnd()
      if (quote) paras.push([{ seg }], (cur = []))
      else cur.push({ seg })
      afterQuote = !!quote
      continue
    }
    words.split('\n\n').forEach((run, i) => {
      if (i) paras.push((cur = []))
      addText(run)
    })
  }
  return paras.filter((p) => p.some((x) => !('text' in x) || x.text.trim()))
}

function SentToken({ seg, ctx }: { seg: DocSeg; ctx: Ctx }): ReactNode {
  switch (seg.k) {
    case 'hash': {
      const id = seg.id ?? ctx.peers.get(seg.name.toLowerCase())
      return id ? <SessionMention id={id} name={seg.name} className="men hash" /> : composedToken(seg, ctx.blocks)
    }
    case 'fref':
      return <PathRef raw={frefTarget(seg.path, seg.root)} resolved={ctx.resolved} />
    case 'term': {
      const part = ctx.terminals.find((t) => t.name === seg.name)
      return part ? <SentTermRef part={part} /> : <TermBox name={seg.name} />
    }
    case 'ref': {
      const block = ctx.blocks.get(seg.id)
      return block ? <RefBox block={block} onOpen={openBlock(block)} /> : null
    }
    default:
      return composedToken(seg, ctx.blocks)
  }
}

export function SentDoc({ doc, terminals = [] }: { doc: ComposerDoc; terminals?: TerminalOutputPart[] | undefined }) {
  const words = doc.segs.map((s) => wordsOf(s) ?? ' ').join('')
  const picked = doc.segs.flatMap((s) => (s.k === 'fref' ? [frefTarget(s.path, s.root)] : []))
  const resolved = useResolvedPaths(words, picked)
  const peers = useMentionPeers()
  const ctx: Ctx = { blocks: new Map(doc.blocks.map((b) => [b.id, b])), resolved, peers, terminals }
  return (
    <>
      {paragraphs(doc.segs, ctx.blocks).map((para, i) => {
        const quote = quoteOf(para, ctx.blocks)
        if (quote) return <UserQuote key={i} text={quote.text} />
        return (
          <p className="ut-p" key={i}>
            {para.map((p, j) => (
              <Fragment key={j}>
                {'text' in p ? renderUserText(p.text, resolved, peers) : <SentToken seg={p.seg} ctx={ctx} />}
              </Fragment>
            ))}
          </p>
        )
      })}
    </>
  )
}
