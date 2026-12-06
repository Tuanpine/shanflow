// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentEvent, ChangeType, FileChange, ModelId } from '@shared/protocol'
import { pathInProject } from '../platform/project-path'
import type { TurnChangeFile, TurnChangePoint, TurnEnd } from '../ports'
import { failureNotice, type AgyTurnEnd } from './errors'
import type { AgyNormalizer } from './normalize'
import type { AgyTurnRecord } from './turn-record'
import { spendOf } from './turn-records'
import type { Usage } from './step-types'

export interface TerminalCtx {
  sessionId: string
  turnId: string
  anchor: string
  workPrompt?: string | undefined
  model: ModelId
  durationMs: number
  usage: Usage | null
  contextTokens: number | undefined
  contextWindow: number
  autoCompactAt: number
  sessionTokens: number
}

const BORN: ReadonlySet<ChangeType> = new Set(['A', 'R'])

export class TurnChanges {
  private readonly files = new Map<string, TurnChangeFile>()

  public constructor(private readonly cwd: string) {}

  public observe(e: AgentEvent): void {
    if (e.type === 'diff.ready') this.record(e.change)
  }

  public take(anchor: string, prompt: string): TurnChangePoint | undefined {
    if (this.files.size === 0) return undefined
    const files = [...this.files.values()]
    this.files.clear()
    return { checkpointUuid: anchor, prompt, files }
  }

  private record(change: FileChange): void {
    const path = pathInProject(this.cwd, change.path)
    const prev = this.files.get(path)
    if (!prev) {
      this.files.set(path, { path, changeType: change.changeType, additions: change.additions, deletions: change.deletions, hunks: [...change.hunks] })
      return
    }
    if (change.changeType === 'D' && BORN.has(prev.changeType)) return void this.files.delete(path)
    prev.changeType = change.changeType === 'D' ? 'D' : prev.changeType === 'D' ? 'M' : prev.changeType
    prev.additions += change.additions
    prev.deletions += change.deletions
    prev.hunks.push(...change.hunks)
  }
}

export function terminalEvents(end: AgyTurnEnd, ctx: TerminalCtx): AgentEvent[] {
  const { sessionId, turnId, anchor } = ctx
  const checkpoint = { checkpointUuid: anchor }
  const terminal: AgentEvent =
    end.end === 'completed'
      ? { type: 'turn.completed', sessionId, turnId, ...checkpoint }
      : end.end === 'interrupted'
        ? { type: 'turn.interrupted', sessionId, turnId, ...checkpoint }
        : {
            type: 'turn.error',
            sessionId,
            turnId,
            message: end.copy.message,
            failure: end.copy.failure,
            itemId: `${anchor}:error`,
            ...checkpoint,
            ...(end.copy.planLimit ? { planLimit: true as const } : {})
          }
  const { tokens } = spendOf(ctx.usage)
  return [
    terminal,
    {
      type: 'usage',
      sessionId,
      ...(ctx.contextTokens !== undefined ? { contextTokens: ctx.contextTokens } : {}),
      contextWindow: ctx.contextWindow,
      autoCompactAt: ctx.autoCompactAt,
      tokens: ctx.sessionTokens
    },
    { type: 'turn.work', sessionId, turnId, promptId: ctx.workPrompt ?? anchor, work: { durationMs: ctx.durationMs, tokens, model: ctx.model } }
  ]
}

export function turnEndOf(end: AgyTurnEnd): TurnEnd {
  return end.end === 'completed' || end.end === 'interrupted' ? { end: end.end } : { end: end.end, message: end.copy.message }
}

export interface RecordCtx extends TerminalCtx {
  at: number
  fast: boolean
  normalizer: AgyNormalizer
  compactionSummary: string | undefined
}

export function turnRecord(end: AgyTurnEnd, ctx: RecordCtx): AgyTurnRecord {
  const stepItemId = ctx.normalizer.compactionItemId
  const { tokens, spend } = spendOf(ctx.usage)
  const failed = end.end === 'failed' || end.end === 'planLimit' ? { failure: failureNotice(end.copy) } : {}
  return {
    turnId: ctx.turnId,
    anchor: ctx.anchor,
    kind: 'turn',
    at: ctx.at,
    sessionId: ctx.sessionId,
    end: end.end,
    durationMs: ctx.durationMs,
    model: ctx.model,
    serviceTier: ctx.fast ? 'priority' : 'standard',
    tokens,
    spend,
    ...(ctx.contextTokens !== undefined ? { contextTokens: ctx.contextTokens, contextWindow: ctx.contextWindow } : {}),
    ...failed,
    ...(stepItemId ? { compaction: { stepItemId, summary: ctx.compactionSummary ?? '', initiator: 'auto-window' as const } } : {})
  }
}
