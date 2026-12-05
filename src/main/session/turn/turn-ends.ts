// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { TurnCompleteInfo, TurnEnd } from '../../ports'

export interface TurnFacts {
  error?: string | undefined
  interrupted?: true | undefined
  walled?: true | undefined
  empty?: true | undefined
  stopped: boolean
}

export type SessionTerminal = 'idle' | 'stopped' | 'error'

type ReportedEnd = TurnEnd & Pick<TurnCompleteInfo, 'unsend'>

export class TurnEnds {
  private readonly ends = new Map<string, ReportedEnd>()

  public constructor(private readonly isStopped: (sessionId: string) => boolean) {}

  public note(sessionId: string, end: ReportedEnd): void {
    this.ends.set(sessionId, end)
  }

  public forget(sessionId: string): void {
    this.ends.delete(sessionId)
  }

  public take(sessionId: string): TurnFacts {
    const end = this.ends.get(sessionId)
    this.ends.delete(sessionId)
    return turnFacts(end, this.isStopped(sessionId))
  }
}

export function turnFacts(reported: ReportedEnd | undefined, stopped: boolean): TurnFacts {
  const facts: TurnFacts = { stopped }
  if (reported?.unsend) facts.empty = true
  switch (reported?.end) {
    case 'interrupted':
      facts.interrupted = true
      break
    case 'planLimit':
      facts.walled = true
      facts.error = reported.message
      break
    case 'failed':
      facts.error = reported.message
  }
  return facts
}

export function terminalOf(facts: TurnFacts): SessionTerminal {
  if (facts.stopped || facts.walled) return 'stopped'
  return facts.error === undefined ? 'idle' : 'error'
}
