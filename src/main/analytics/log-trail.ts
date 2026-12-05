// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { ANALYTICS_POLICY } from './usage-policy'

interface TrailLine {
  at: number
  tag: string | null
  scope: string
  text: string
}

const TAG = /^\[([0-9a-f]{8})\]/

const sessionTag = (text: string): string | null => TAG.exec(text)?.[1] ?? null

export class LogTrail {
  private readonly lines: TrailLine[] = []

  public add(at: number, scope: string, text: string): void {
    this.lines.push({ at, tag: sessionTag(text), scope, text: text.slice(0, ANALYTICS_POLICY.errorTextMax) })
    if (this.lines.length > ANALYTICS_POLICY.trailMax) this.lines.shift()
  }

  public before(at: number, text: string, scrub: (text: string) => string): string[] {
    const tag = sessionTag(text)
    return this.lines
      .filter((l) => tag === null || l.tag === tag)
      .slice(-ANALYTICS_POLICY.contextMax)
      .map((l) => `-${((at - l.at) / 1000).toFixed(1)}s ${l.scope} ${scrub(l.text)}`.slice(0, ANALYTICS_POLICY.contextLineMax))
  }
}
