// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { StepFinal, StepUpdate } from './step-types'

const CLOSED_KEPT = 16

function finalOf(u: StepUpdate): StepFinal {
  const { textDelta: _t, thinkingDelta: _th, ...step } = u
  return step
}

export class HistoryCache {
  private readonly steps = new Map<string, Map<string, StepFinal>>()
  private readonly open = new Set<string>()

  public get(cid: string): StepFinal[] | undefined {
    const known = this.steps.get(cid)
    if (!known) return undefined
    this.touch(cid, known)
    return [...known.values()]
  }

  public seed(cid: string, steps: readonly StepFinal[]): void {
    this.touch(cid, new Map(steps.map((s) => [s.id, s])))
    this.trim()
  }

  public step(cid: string, u: StepUpdate): void {
    let known = this.steps.get(cid)
    if (!known) {
      known = new Map()
      this.touch(cid, known)
    }
    const prev = known.get(u.id)
    const next = finalOf(u)
    const text = next.text ?? (u.textDelta || prev?.text ? `${prev?.text ?? ''}${u.textDelta ?? ''}` : undefined)
    const thinking = next.thinking ?? (u.thinkingDelta || prev?.thinking ? `${prev?.thinking ?? ''}${u.thinkingDelta ?? ''}` : undefined)
    known.set(u.id, { ...prev, ...next, ...(text !== undefined ? { text } : {}), ...(thinking !== undefined ? { thinking } : {}) })
  }

  public opened(cid: string): void {
    this.open.add(cid)
  }

  public closed(cid: string): void {
    this.open.delete(cid)
    this.trim()
  }

  public forget(cid: string): void {
    this.steps.delete(cid)
    this.open.delete(cid)
  }

  private touch(cid: string, known: Map<string, StepFinal>): void {
    this.steps.delete(cid)
    this.steps.set(cid, known)
  }

  private trim(): void {
    const closed = [...this.steps.keys()].filter((cid) => !this.open.has(cid))
    for (const cid of closed.slice(0, Math.max(0, closed.length - CLOSED_KEPT))) this.steps.delete(cid)
  }
}
