// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { PromptImage } from '@shared/protocol'
import type { ComposerDoc } from './composer-types'

export function textDoc(text: string, images: PromptImage[] = []): ComposerDoc {
  return { segs: text ? [{ k: 'text', text }] : [], blocks: [], images, files: [] }
}

export function joinDocs(docs: readonly ComposerDoc[]): ComposerDoc {
  return {
    segs: docs.flatMap((d, i) => (i ? [{ k: 'text' as const, text: '\n\n' }, ...d.segs] : d.segs)),
    blocks: docs.flatMap((d) => d.blocks),
    images: docs.flatMap((d) => d.images),
    files: docs.flatMap((d) => d.files)
  }
}
