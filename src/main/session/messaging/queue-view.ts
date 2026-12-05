// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type {
  ChildReportRow,
  MessageProvenance,
  PageNotesPart,
  PromptFile,
  PromptImage,
  QuestionAnswer,
  QueueItemView,
  SendMention
} from '@shared/protocol'

export interface QueuedMessage {
  from: MessageProvenance
  fromId: string
  sendId: string
  text: string
  title?: string
  needsResponse?: boolean
  hopsSinceUser: number
  seq: number
  report?: ChildReportRow[]
}

export interface OwnQueued {
  clientMsgId: string
  text: string
  images?: PromptImage[] | undefined
  files?: PromptFile[] | undefined
  pageNotes?: PageNotesPart | undefined
  mention?: SendMention | undefined
  answer?: QuestionAnswer | undefined
  seq: number
}

export type HeadPick = { kind: 'own'; item: OwnQueued } | { kind: 'inbound'; item: QueuedMessage }

export function queueSnapshot(inbound: QueuedMessage[], own: OwnQueued[]): QueueItemView[] {
  const rows: Array<{ seq: number; view: QueueItemView }> = [
    ...inbound.map((m) => ({
      seq: m.seq,
      view: {
        id: m.sendId,
        kind: 'inbound' as const,
        text: m.text,
        from: m.from,
        ...(m.title !== undefined ? { title: m.title } : {})
      }
    })),
    ...own.map((o) => ({
      seq: o.seq,
      view: {
        id: o.clientMsgId,
        kind: 'own' as const,
        text: o.text,
        ...(o.mention !== undefined ? { mention: o.mention } : {}),
        ...(o.images?.length || o.pageNotes?.images.length ? { hasImages: true } : {}),
        ...(o.files?.length ? { hasFiles: true } : {}),
        ...(o.pageNotes ? { hasNotes: true } : {})
      }
    }))
  ]
  rows.sort((a, b) => a.seq - b.seq)
  return rows.map((r) => r.view)
}
