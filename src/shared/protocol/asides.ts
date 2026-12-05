// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { BaseEvent } from './domain'
import type { PromptImage } from './session-options'

export type AsideKind = 'digest'

export interface AsideExchange {
  question: string
  response: string
  images?: PromptImage[] | undefined
}

export interface AsideAsk {
  asideId: string
  askId: string
  question: string
  images?: PromptImage[] | undefined
  ref?: string | undefined
  kind?: AsideKind | undefined
  history?: AsideExchange[] | undefined
  simple?: true | undefined
}

export type AsideQuestion = Omit<AsideAsk, 'asideId' | 'askId'>

export const asideImages = (ask: AsideQuestion): PromptImage[] => [
  ...(ask.history ?? []).flatMap((x) => x.images ?? []),
  ...(ask.images ?? [])
]

export type AsideLookupKind = 'file' | 'search' | 'site'

export type AsideLookupState = 'reading' | 'asking' | 'done' | 'declined'

export type AsideLookupAnswer = 'once' | 'turn' | 'session' | 'deny'

export interface AsideLookup {
  id: string
  kind: AsideLookupKind
  label: string
  target: string
  state: AsideLookupState
}

export type AsideDeltaEvent = BaseEvent & { type: 'aside.delta'; askId: string; text: string }

export type AsideLookupEvent = BaseEvent & { type: 'aside.lookup'; askId: string; lookup: AsideLookup }

export type AsideTokensEvent = BaseEvent & { type: 'aside.tokens'; askId: string; tokens: number }

export type AsideEvent = AsideDeltaEvent | AsideLookupEvent | AsideTokensEvent

export interface AsideReply {
  text: string
  tokens: number
  lookups: AsideLookup[]
  stopped?: true | undefined
}

export interface AsideError {
  error: string
}

export interface AsideMessageRef {
  id?: string | undefined
  opening: string
}

export type AsideScope =
  | { kind: 'session' }
  | { kind: 'explain'; message: AsideMessageRef }
  | { kind: 'message'; message: AsideMessageRef; quote?: string | undefined }
  | { kind: 'before-first-turn' }

export interface AsideRecordExchange {
  question: string
  images?: PromptImage[] | undefined
  quote?: string | undefined
  answer?: string | undefined
  lookups: AsideLookup[]
  tokens?: number | undefined
  stopped?: true | undefined
  failed?: true | undefined
  turnsAtAsk: number
}

export interface AsideRecord {
  id: string
  scope: AsideScope
  startedAt: number
  lastAskedAt: number
  exchanges: AsideRecordExchange[]
  simple?: true | undefined
}

export const asideSpent = (aside: { exchanges: ReadonlyArray<{ tokens?: number | undefined }> }): number =>
  aside.exchanges.reduce((n, x) => n + (x.tokens ?? 0), 0)

export interface AsidesKept {
  records: AsideRecord[]
  deletedTokens: number
}

export interface AsidesApi {
  askAside(sessionId: string, ask: AsideAsk): Promise<AsideReply | AsideError>
  stopAside(sessionId: string, askId: string): Promise<void>
  answerAsideLookup(sessionId: string, lookupId: string, answer: AsideLookupAnswer): Promise<void>
  prepareAside(sessionId: string): Promise<void>
  releaseAside(sessionId: string): Promise<void>
  listAsides(sessionId: string): Promise<AsidesKept>
  saveAside(sessionId: string, record: AsideRecord): Promise<void>
  deleteAside(sessionId: string, asideId: string): Promise<void>
}
