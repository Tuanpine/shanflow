// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { isSessionSend } from '@shared/tool-kind'
import type { ThreadItem } from './types'

type ActionThreadItem = Extract<ThreadItem, { role: 'action' }>

export function joinSendReceipt(
  items: ThreadItem[],
  title: string | undefined,
  send: NonNullable<ActionThreadItem['send']>
): ThreadItem[] | undefined {
  const open = items.filter(
    (it): it is ActionThreadItem =>
      it.role === 'action' &&
      isSessionSend(it.card.tool) &&
      it.card.status === 'running' &&
      !it.card.parentId &&
      !it.send
  )
  const card = open.find((it) => it.card.headline === title) ?? open[0]
  return card && [...items.filter((it) => it !== card), { ...card, send }]
}
