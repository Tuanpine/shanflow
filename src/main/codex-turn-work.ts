// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { app } from 'electron'
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs'
import { appendFile, readdir, readFile, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { CODEX_PREFIX } from '@shared/codex'
import type { AgentEngine, PlanStep, UsageCaps } from '@shared/protocol'
import type { TurnSpend, TurnWorkRecord } from './codex/m3-seams'
import type { TokenTurnRecord, UsageTurnSource } from './ports'
import { logger } from './platform/logger'

export type TurnWorkLine = TurnWorkRecord
const log = logger('codex-turn-work')
const errorText = (err: unknown): string => (err instanceof Error ? err.message : String(err))
const agentSessionIdOf = (fileName: string): string => fileName.replace(/\.jsonl$/, '').replace(/^codex-/, CODEX_PREFIX)

export class CodexTurnWorkStore implements UsageTurnSource {
  public readonly engine: AgentEngine = 'codex'
  public readonly caps: UsageCaps = { cacheReads: true, coldWrites: false, compactions: false, planCard: false }
  private readonly writes = new Map<string, Promise<void>>()
  private readonly runs = new Map<string, TurnWorkLine>()
  private isDirReady = false

  public constructor(private readonly dir: () => string) {}

  public async turns(): Promise<TokenTurnRecord[]> {
    const names = (await readdir(this.dir()).catch(() => [])).filter((n) => n.endsWith('.jsonl'))
    return (await Promise.all(names.map((name) => this.fileTurns(name)))).flat()
  }

  public record(agentSessionId: string, rec: TurnWorkLine): void {
    this.runs.delete(agentSessionId)
    const file = this.file(agentSessionId)
    this.ensureDir()
    this.enqueue(file, () => appendFile(file, JSON.stringify(rec) + '\n', 'utf8'))
  }

  public planned(agentSessionId: string, rec: TurnWorkLine): void {
    this.runs.set(agentSessionId, rec)
  }

  public running(agentSessionId: string): Record<string, TurnWorkLine> {
    const rec = this.runs.get(agentSessionId)
    return rec ? { [rec.codexTurnId]: rec } : {}
  }

  public read(agentSessionId: string): Record<string, TurnWorkLine> {
    const file = this.file(agentSessionId)
    return existsSync(file) ? linesOf(readFileSync(file, 'utf8')) : {}
  }

  public delete(agentSessionId: string): void {
    const file = this.file(agentSessionId)
    try {
      rmSync(file, { force: true })
    } catch (err) {
      log.warn(`delete ${agentSessionId} failed: ${errorText(err)}`)
    }
    if (this.writes.has(file)) this.enqueue(file, () => rm(file, { force: true }))
  }

  private async fileTurns(name: string): Promise<TokenTurnRecord[]> {
    const lines = linesOf(await readFile(join(this.dir(), name), 'utf8').catch(() => ''))
    return Object.values(lines).flatMap(({ at, sessionId, spend, model, contextTokens }): TokenTurnRecord[] =>
      spend && at !== undefined && sessionId !== undefined
        ? [{ at, sessionId, agentSessionId: agentSessionIdOf(name), ...spend, model, contextTokens }]
        : []
    )
  }

  private enqueue(file: string, op: () => Promise<void>): void {
    const next = (this.writes.get(file) ?? Promise.resolve())
      .then(op)
      .catch((err: unknown) => log.warn(`${file}: ${errorText(err)}`))
    this.writes.set(file, next)
    void next.then(() => {
      if (this.writes.get(file) === next) this.writes.delete(file)
    })
  }

  private file(agentSessionId: string): string {
    return join(this.dir(), `${agentSessionId.replace(/[^a-zA-Z0-9_-]/g, '-')}.jsonl`)
  }

  private ensureDir(): void {
    if (this.isDirReady) return
    mkdirSync(this.dir(), { recursive: true })
    this.isDirReady = true
  }
}

export const codexTurnWorkStore = new CodexTurnWorkStore(() => join(app.getPath('userData'), 'codex-turn-work'))

function linesOf(text: string): Record<string, TurnWorkLine> {
  const records: Record<string, TurnWorkLine> = {}
  for (const line of text.split('\n')) {
    const rec = parseLine(line)
    if (rec) records[rec.codexTurnId] = rec
  }
  return records
}

function parseLine(line: string): TurnWorkLine | undefined {
  if (!line.trim()) return undefined
  try {
    return toTurnWorkLine(JSON.parse(line))
  } catch {
    return undefined
  }
}

function toTurnWorkLine(value: unknown): TurnWorkLine | undefined {
  if (!isRecord(value) || typeof value.codexTurnId !== 'string' || typeof value.tokens !== 'number') return undefined
  return {
    codexTurnId: value.codexTurnId,
    tokens: value.tokens,
    model: optionalString(value.model),
    reroutedFrom: optionalString(value.reroutedFrom),
    reroutedReason: value.reroutedReason === 'safety' || value.reroutedReason === 'other' ? value.reroutedReason : undefined,
    contextTokens: optionalNumber(value.contextTokens),
    contextWindow: optionalNumber(value.contextWindow),
    threadTokens: optionalNumber(value.threadTokens),
    at: optionalNumber(value.at),
    sessionId: optionalString(value.sessionId),
    spend: spendOf(value.spend),
    status: value.status === 'interrupted' || value.status === 'failed' ? value.status : undefined,
    plan: Array.isArray(value.plan) ? (value.plan as PlanStep[]) : undefined,
    planAfter: optionalString(value.planAfter)
  }
}

const spendOf = (v: unknown): TurnSpend | undefined =>
  isRecord(v) && typeof v.input === 'number' && typeof v.cachedInput === 'number' && typeof v.output === 'number'
    ? { input: v.input, cachedInput: v.cachedInput, output: v.output }
    : undefined

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null
const optionalString = (value: unknown): string | undefined => (typeof value === 'string' ? value : undefined)
const optionalNumber = (value: unknown): number | undefined => (typeof value === 'number' ? value : undefined)
