// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { AGY_REFUSAL } from '@shared/nesting'
import type { EnginePolicy, Reach, SessionRef } from '../ports'

export class AntigravityPolicy implements EnginePolicy {
  public constructor(private readonly crossEngine: () => boolean = () => false) {}

  public refusal(from: SessionRef, to: SessionRef, via: Reach): string | undefined {
    if (this.crossEngine()) return undefined
    if (from.sessionId !== undefined && from.sessionId === to.sessionId) return undefined
    if (this.google(from)) return AGY_REFUSAL.caller
    if (!this.google(to)) return undefined
    return via === 'delegate' || via === 'schedule' ? AGY_REFUSAL.delegate : AGY_REFUSAL.reach
  }

  public acceptsAppPrompts(to: SessionRef): boolean {
    return this.crossEngine() || !this.google(to)
  }

  public pullsResults(ref: SessionRef): boolean {
    return this.google(ref)
  }

  private google(ref: SessionRef): boolean {
    return ref.engine === 'antigravity'
  }
}
