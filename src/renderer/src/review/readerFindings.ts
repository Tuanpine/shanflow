// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ReactNode } from 'react'
import type { FileModel } from './reader/model'
import { changeAt, type ReaderFinding } from './reader/findings'
import type { ViewFindings } from './reader/views'

export interface ReaderFindings {
  items: ReaderFinding[]
  curId?: string | undefined
  hidden: boolean
  onPick: (id: string) => void
  foot?: ReactNode
  slot?: ((f: ReaderFinding, cur: boolean) => ReactNode) | undefined
  alone?: ReactNode
}

const curOf = (f: ReaderFindings | undefined): ReaderFinding | undefined => f?.items.find((x) => x.id === f.curId)

export function findingReveal(f: ReaderFindings | undefined): [number, number] {
  const cur = curOf(f)
  return cur ? [cur.line, cur.endLine ?? cur.line] : [0, 0]
}

export function readerFindings(
  f: ReaderFindings | undefined,
  path: string | undefined,
  model: FileModel | null
): { holdAt: number | null; view: ViewFindings | undefined } {
  const cur = curOf(f)
  if (!f || !model) return { holdAt: null, view: undefined }
  return {
    holdAt: cur ? changeAt(model.changes, cur.line) : null,
    view: {
      items: f.items,
      curId: f.curId,
      onPick: f.onPick,
      scrollKey: cur ? `${cur.id}\0${path}\0${model.whole}` : null,
      hidden: f.hidden,
      slot: f.slot
    }
  }
}
