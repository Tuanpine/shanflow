// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ComposerBlock } from '../../../store/types'
import { RefBox } from './composedTokens'
import { openInlineFromEvent } from '../../lib/openFile'
import { PASTED_NAME, imageDoc, imageName, pastedDoc } from './inlineDoc'
import type { UserToken } from './userTokens'

export function openBlock(block: ComposerBlock): (e: { metaKey: boolean; ctrlKey: boolean }) => void {
  const m = block.media
  if (!m) return (e) => openInlineFromEvent(e, PASTED_NAME, pastedDoc(block.text))
  const url = `data:${m.mediaType};base64,${m.data}`
  return (e) => openInlineFromEvent(e, imageName(url), imageDoc(url))
}

function blockOf(token: UserToken): ComposerBlock {
  if (token.k !== 'image') return { id: token.k, kind: token.k, text: token.text }
  const [, mediaType = 'image', data = ''] = /^data:([^;,]+);base64,(.*)$/s.exec(token.src) ?? []
  const bytes = Math.round((data.length * 3) / 4)
  return { id: 'media', kind: 'media', text: '', media: { mediaType, data, bytes, held: { name: token.name, mediaType, data: '', size: token.size ?? bytes } } }
}

export function FoldedToken({ token }: { token: UserToken }) {
  const block = blockOf(token)
  return <RefBox block={block} onOpen={openBlock(block)} />
}
