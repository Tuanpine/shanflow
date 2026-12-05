// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { PromptFile } from '@shared/protocol'
import { originalName } from '@shared/uniquify'
import type { ComposerBlock, ComposerDoc } from '../../store/types'
import { attachmentFromImage, type Attachment } from './image'
import type { RichInputHandle } from './RichInput'

export interface Row {
  blocks: ComposerBlock[]
  images: Attachment[]
  files: PromptFile[]
}

export interface Landing {
  wrapper: HTMLElement
  nodes: ChildNode[]
  added: Set<string>
}

const fileKey = (f: PromptFile): string => `${originalName(f.name)}\0${f.size}\0${f.mediaType}`

export function land(
  rich: RichInputHandle,
  row: Row,
  doc: ComposerDoc,
  takeFocus: boolean
): { row: Row; landing: Landing } | null {
  const imagesHere = new Set(row.images.map((a) => a.data))
  const images = doc.images.filter((im) => !imagesHere.has(im.data)).map(attachmentFromImage)
  const filesHere = new Set(row.files.map(fileKey))
  const files = doc.files.filter((f) => !filesHere.has(fileKey(f)))
  const wrapper = rich.prepend(doc.segs, doc.blocks, takeFocus)
  if (!wrapper) return null
  const added = new Set([...doc.blocks, ...images, ...files].map((x) => x.id))
  return {
    row: {
      blocks: [...row.blocks, ...doc.blocks],
      images: [...images, ...row.images],
      files: [...files, ...row.files]
    },
    landing: { wrapper, nodes: [...wrapper.childNodes], added }
  }
}

export function takeBack(rich: RichInputHandle, row: Row, l: Landing): Row {
  rich.takeBack(l.wrapper, l.nodes)
  return {
    blocks: row.blocks.filter((b) => !l.added.has(b.id)),
    images: row.images.filter((a) => !l.added.has(a.id)),
    files: row.files.filter((f) => !l.added.has(f.id))
  }
}
