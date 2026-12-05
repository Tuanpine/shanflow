// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ActionCard, FileChange } from '@shared/protocol'
import { target, verbsForCard } from '../../lib/actionVerb'
import { splitName } from '../../lib/uniqueSuffix'
import type { ActionItem } from '../units'

export function headerVerb(card: ActionCard): string {
  const v = verbsForCard(card)
  return card.status === 'running' ? v.doing : v.done
}

const isFileAction = (card: ActionCard): boolean =>
  card.kind === 'read' || card.kind === 'edit' || card.kind === 'write'

export interface RowHeader {
  verb: string | undefined
  verbClass: string
  anchor: boolean
  path: string | undefined
  text: string
  title: string | undefined
}

export function rowHeader(item: ActionItem): RowHeader {
  const { card } = item
  const file = isFileAction(card)
  const said = item.summaryText ?? target(card)
  return {
    verb: card.kind === 'bash' ? undefined : headerVerb(card),
    verbClass: card.kind === 'skill' || card.kind === 'message' ? `act-verb ${card.kind}` : 'act-verb',
    anchor: file || card.kind === 'web',
    path: file ? card.subtitle : undefined,
    text: card.status === 'running' ? said.trim() : file ? target(card) : said,
    title: card.kind === 'web' ? card.subtitle : undefined
  }
}

export type Payload =
  | { kind: 'none' }
  | { kind: 'message' }
  | { kind: 'diff'; diff: FileChange }
  | { kind: 'term'; cmd: string | undefined; output: string | undefined }

export interface BodyPlan {
  path: boolean
  detail: string | undefined
  payload: Payload
}

const NONE: Payload = { kind: 'none' }

function payloadOf(item: ActionItem, nested: boolean, shown: string | undefined): Payload {
  const { card, diff } = item
  const cmd = card.kind === 'bash' ? (card.detail ?? card.subtitle) : undefined
  const term: Payload = { kind: 'term', cmd, output: shown }
  if (nested) return shown === undefined ? NONE : term
  if (card.kind === 'message') return { kind: 'message' }
  if (cmd !== undefined) return cmd || shown !== undefined ? term : NONE
  if (diff) return { kind: 'diff', diff }
  return shown === undefined ? NONE : term
}

export function bodyPlan(item: ActionItem, nested: boolean): BodyPlan | undefined {
  const { card, output, diff } = item
  const file = isFileAction(card)
  const shown = output.trim() && !file ? output : undefined
  const path = file && !!splitName(card.subtitle).dir
  if (!nested && !diff && shown === undefined && !path && !card.detail && !card.images?.length) return undefined
  return { path, detail: card.kind === 'bash' ? undefined : card.detail, payload: payloadOf(item, nested, shown) }
}
