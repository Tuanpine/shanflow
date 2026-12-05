// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AsideAsk, AsideError, AsideEvent, AsideLookup, AsideReply } from '@shared/protocol'
import type { AsideAnswer, AsideBusy, AsideStream } from '../ports'
import { AsideDeltas } from './aside-deltas'
import type { AsideUnopened } from './aside-fork-slot'
import type { AsideWebGate, WebAsker } from './aside-web-gate'

export type AsideOutcome = AsideAnswer | AsideBusy | AsideUnopened | AsideError | null

const REVIVE_FAILED = 'Could not open this side chat — the session could not be revived.'
const NO_ANSWER = 'The side chat could not answer from the session context.'
const BUSY = 'Another side question is still running — try again in a moment.'
const REPLACED = 'A newer side question replaced this one.'

export const isAnswer = (outcome: AsideOutcome): outcome is AsideAnswer => !!outcome && 'text' in outcome

function ended(lookup: AsideLookup): AsideLookup {
  if (lookup.state === 'asking') return { ...lookup, state: 'declined' }
  return lookup.state === 'reading' ? { ...lookup, state: 'done' } : lookup
}

export class LiveAsk implements WebAsker {
  public readonly sessionId: string
  public readonly asideId: string
  public readonly askId: string
  public readonly stream: AsideStream
  private readonly abort = new AbortController()
  private readonly deltas: AsideDeltas
  private readonly lookups = new Map<string, AsideLookup>()
  private stopped = false
  private settled = false
  private text = ''

  public constructor(
    sessionId: string,
    ask: AsideAsk,
    private readonly emit: (event: AsideEvent) => void,
    web: AsideWebGate
  ) {
    this.sessionId = sessionId
    this.asideId = ask.asideId
    this.askId = ask.askId
    this.deltas = new AsideDeltas((text) => emit({ type: 'aside.delta', sessionId, askId: ask.askId, text }))
    this.stream = {
      signal: this.abort.signal,
      onDelta: (text) => this.write(text),
      onTokens: (tokens) => {
        if (!this.abort.signal.aborted) emit({ type: 'aside.tokens', sessionId, askId: ask.askId, tokens })
      },
      onLookup: (lookup) => this.show(lookup),
      approveWeb: (lookup) => web.approve(this, lookup)
    }
  }

  public get signal(): AbortSignal {
    return this.abort.signal
  }

  public show(lookup: AsideLookup): void {
    if (this.settled) return
    this.lookups.set(lookup.id, lookup)
    this.emit({ type: 'aside.lookup', sessionId: this.sessionId, askId: this.askId, lookup })
  }

  public replace(): void {
    this.abort.abort()
  }

  public stop(): void {
    this.stopped = true
    this.abort.abort()
  }

  public settle(outcome: AsideOutcome): AsideReply | AsideError {
    this.settled = true
    this.deltas.close()
    const lookups = [...this.lookups.values()].map(ended)
    const replaced = this.abort.signal.aborted && !this.stopped
    if (isAnswer(outcome)) return replaced ? { error: REPLACED } : { ...outcome, lookups }
    if (this.stopped) return { text: this.text.trim(), tokens: 0, lookups, stopped: true }
    if (replaced) return { error: REPLACED }
    if (!outcome) return { error: NO_ANSWER }
    if ('busy' in outcome) return { error: BUSY }
    return 'unopened' in outcome ? { error: REVIVE_FAILED } : outcome
  }

  private write(text: string): void {
    if (this.abort.signal.aborted) return
    this.text += text
    this.deltas.push(text)
  }
}
