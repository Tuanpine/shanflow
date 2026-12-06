// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { CompactFacts, HistoryItem, PlanStep, WakeTask } from '@shared/protocol'
import { isSessionStart } from '@shared/tool-kind'
import { AgentNames } from '../agent-names'
import {
  cardDetail,
  classify,
  extractText,
  isToolDenial,
  label,
  resultLabel,
  showsOutput,
  summarize,
  taskCardFields
} from '../tool-format'
import { isDestructive } from '../tool-danger'
import { sentOnTrust, sentRelation } from '../message-card'
import {
  TaskPlanAccumulator,
  blockItemId,
  claudeFailure,
  classifyQueuedCommandFrame,
  classifyUserFrame,
  type ClassifiedUserFrame,
  TurnWorkTally,
  dedupeTranscriptFrames,
  frameAt as parseAt,
  imageDataUrls,
  parseWorkflowMeta,
  pruneDeadBranches,
  stopPlanItem,
  answeredQuestionItem,
  reportItemId,
} from '../transcript'
import type { PlanDecisionEntry } from '../transcript/plan-decision-sidecar'
import type { FrameContentBlock, TranscriptFrame } from './transcript-frame'
import type { AnsweredQuestionEntry } from '../ports'
import { diffFromToolUse } from './history-diff'
import { promptId, promptItem } from './prompt-item'
import { hydrateThinking, type ThinkingSidecar } from '../transcript/thinking-sidecar'

export const MAX_HISTORY = 2000

const isEngineFiller = (obj: TranscriptFrame): boolean =>
  obj.type === 'assistant' && obj.message?.model === '<synthetic>' && !obj.isApiErrorMessage && obj.error === undefined

export interface ParseHistoryOpts {
  partials?: Record<string, string>
  sidecar?: ThinkingSidecar
  deadRoots?: string[]
  planDecisions?: Map<string, PlanDecisionEntry>
  answered?: Map<string, AnsweredQuestionEntry>
  cwd?: string
}

type ReplaySidecars = Required<Omit<ParseHistoryOpts, 'deadRoots' | 'cwd'>>

export function parseHistory(raw: string, opts: ParseHistoryOpts = {}): HistoryItem[] {
  return drain(replaySteps(dedupeTranscriptFrames(raw), opts))
}

function drain<T>(steps: Generator<unknown, T>): T {
  for (;;) {
    const r = steps.next()
    if (r.done) return r.value
  }
}

export function* replaySteps(frames: TranscriptFrame[], opts: ParseHistoryOpts): Generator<void, HistoryItem[]> {
  const state = new ReplayState(
    {
      partials: opts.partials ?? {},
      sidecar: opts.sidecar ?? new Map(),
      planDecisions: opts.planDecisions ?? new Map(),
      answered: opts.answered ?? new Map()
    },
    opts.cwd
  )
  const handlers: Record<string, (obj: TranscriptFrame) => void> = {
    user: (obj) => state.onUserFrame(obj),
    assistant: (obj) => state.onAssistantFrame(obj),
    attachment: (obj) => state.onAttachmentFrame(obj),
    system: (obj) => state.onSystemFrame(obj)
  }
  for (const obj of pruneDeadBranches(frames, opts.deadRoots ?? [])) {
    if (!isEngineFiller(obj)) handlers[obj.type ?? '']?.(obj)
    yield
  }
  state.finish()
  return state.items
}

class ReplayState {
  public readonly items: HistoryItem[] = []
  private readonly actionIndex = new Map<string, number>()
  private readonly toolUseAt = new Map<string, number>()
  private readonly workflowPhases = new Map<string, number>()
  private readonly plan = new TaskPlanAccumulator()
  private readonly agentNames = new AgentNames()
  private readonly persistedIds = new Set<string>()
  private planIdx = -1
  private readonly exitPlanIds = new Set<string>()
  private readonly thinkingOrdinals = new Map<string, number>()
  private readonly blockCounts = new Map<string, number>()
  private boundary: CompactFacts | undefined
  private work: { userIdx: number; tally: TurnWorkTally } | null = null

  public constructor(
    private readonly sidecars: ReplaySidecars,
    private readonly cwd?: string
  ) {}

  private onThinkingBlock(block: FrameContentBlock, messageId: string, id: string): void {
    const ordinal = this.thinkingOrdinals.get(messageId) ?? 0
    this.thinkingOrdinals.set(messageId, ordinal + 1)
    const { text, ms } = hydrateThinking(block, this.sidecars.sidecar, messageId, ordinal)
    if (text.trim()) this.items.push({ kind: 'thinking', id, text, ...(ms > 0 ? { durationMs: ms } : {}) })
  }

  private nextBlockId(owner: string): string {
    const index = this.blockCounts.get(owner) ?? 0
    this.blockCounts.set(owner, index + 1)
    return blockItemId(owner, index)
  }

  public onUserFrame(obj: TranscriptFrame): void {
    const at = parseAt(obj)
    const frame = classifyUserFrame(obj)
    if (!frame) return
    for (const block of frame.toolResults) this.onToolResult(obj, block)
    switch (frame.kind) {
      case 'compact-summary':
        if (frame.text.trim()) this.pushAssistant(String(obj.uuid), frame.text, at, this.boundary ?? {})
        this.boundary = undefined
        break
      case 'local-command':
        this.settleWork()
        break
      case 'interrupt':
        this.touchWork(at)
        this.restorePartial(obj.interruptedMessageId, typeof obj.message?.content === 'string' ? at : undefined)
        this.items.push({ kind: 'notice', id: String(obj.uuid), notice: { kind: 'stopped' } })
        stopPlanItem(this.items[this.planIdx])
        break
      case 'prompt':
        this.onPrompt(frame, obj, at)
        break
      case 'wake':
        this.pushWake(frame.wake!, String(obj.uuid), at)
        break
      case 'carried':
        this.items.push({ kind: 'carried', id: String(obj.uuid), ...frame.carry! })
        break
      default:
        this.touchWork(at)
    }
  }

  private onPrompt(frame: ClassifiedUserFrame, obj: TranscriptFrame, at: number | undefined): void {
    const id = promptId(obj)
    if (frame.carried) {
      this.settleWork()
      this.items.push(promptItem(frame.carried, at, reportItemId(id)))
    }
    this.pushPrompt(frame, obj, at, true)
    frame.framed?.forEach((app, n) => this.items.push(promptItem(app, at, `${id}:${n + 1}`)))
    if (frame.framed && this.work) this.work.userIdx = this.items.length - 1
  }

  public onAttachmentFrame(obj: TranscriptFrame): void {
    const frame = classifyQueuedCommandFrame(obj)
    if (frame) this.pushPrompt(frame, obj, parseAt(obj))
  }

  public onAssistantFrame(obj: TranscriptFrame): void {
    const content = obj.message?.content
    if (!Array.isArray(content)) return
    const at = parseAt(obj)
    const messageId = typeof obj.message?.id === 'string' ? obj.message.id : ''
    if (messageId) this.persistedIds.add(messageId)
    this.work?.tally.reply(obj.message, at)
    const owner = messageId || String(obj.uuid)
    for (const block of content) {
      const id = this.nextBlockId(owner)
      if (block?.type === 'thinking') {
        this.onThinkingBlock(block, messageId, id)
      } else if (block?.type === 'text' && typeof block.text === 'string') {
        if (block.text.trim()) this.pushText(id, obj, block.text, at)
      } else if (block?.type === 'tool_use') {
        this.onToolUse(block, at)
      }
    }
  }

  private emitPlanDecision(id: string, block: FrameContentBlock): void {
    this.exitPlanIds.add(id)
    const entry = this.sidecars.planDecisions.get(id)
    if (!entry) return
    const plan = typeof block.input?.plan === 'string' ? block.input.plan : ''
    const record = { plan, mode: entry.mode, resolution: entry.resolution, at: entry.at }
    this.items.push({ kind: 'plan-decision', id: `${id}:decision`, record })
  }

  private ownRecord(name: string, id: string, block: FrameContentBlock): boolean {
    if (name === 'ExitPlanMode') {
      this.emitPlanDecision(id, block)
      return true
    }
    const answered = name === 'AskUserQuestion' ? this.sidecars.answered.get(id) : undefined
    if (answered) this.items.push(answeredQuestionItem(answered))
    return answered !== undefined
  }

  private onToolUse(block: FrameContentBlock, at: number | undefined): void {
    const name = block.name ?? ''
    const id = block.id ?? ''
    if (at !== undefined) this.toolUseAt.set(id, at)
    this.notePhases(name, id, block.input?.script)
    if (this.ownRecord(name, id, block)) return
    const plan = this.plan.onToolUse(name, id, block.input)
    if (plan.handled) {
      if (plan.steps) this.setPlan(plan.steps, id)
      return
    }
    const kind = classify(name)
    this.agentNames.onToolUse(name, id, block.input)
    const diff = diffFromToolUse(name, block.input, this.cwd)
    const output =
      kind === 'message' && typeof block.input?.message === 'string'
        ? block.input.message
        : kind === 'task' && typeof block.input?.prompt === 'string'
          ? `Prompt:\n${block.input.prompt.trim()}`
          : ''
    const resultLabelValue = diff ? `+${diff.additions} −${diff.deletions}` : undefined
    this.items.push({
      kind: 'action',
      id,
      card: {
        id,
        kind,
        name: label(name),
        tool: name,
        subtitle: summarize(name, block.input, this.agentNames.resolve),
        ...cardDetail(name, block.input, this.agentNames.resolve),
        destructive: isDestructive(name, block.input ?? {}),
        status: 'done',
        ...(resultLabelValue !== undefined ? { resultLabel: resultLabelValue } : {}),
        ...taskCardFields(kind, block.input)
      },
      output,
      ...(diff !== undefined ? { diff } : {})
    })
    this.actionIndex.set(id, this.items.length - 1)
  }

  private onToolResult(obj: TranscriptFrame, block: FrameContentBlock): void {
    if (this.exitPlanIds.has(block.tool_use_id ?? '')) return
    const plan = this.plan.onToolResult(block.tool_use_id ?? '', obj.toolUseResult, block.content, block.is_error === true)
    if (plan.handled) {
      if (plan.steps) this.setPlan(plan.steps, block.tool_use_id ?? '')
      return
    }
    this.agentNames.onToolResult(block.tool_use_id ?? '', extractText(block.content))
    applyResult(this.items, this.actionIndex, block, isToolDenial(obj.toolUseResult))
    this.markSent(block, parseAt(obj))
  }

  private markSent(block: FrameContentBlock, at: number | undefined): void {
    const item = this.items[this.actionIndex.get(block.tool_use_id ?? '') ?? -1]
    if (item?.kind !== 'action') return
    if (isSessionStart(item.card.tool)) {
      if (at !== undefined) item.sent = { at }
      return
    }
    if (item.card.kind !== 'message') return
    if (item.card.resultLabel !== 'sent' && item.card.resultLabel !== 'queued') return
    const text = extractText(block.content)
    const relation = sentRelation(text)
    const skipped = relation ? { relation } : sentOnTrust(text) ? { trusted: true as const } : {}
    item.sent = { ...(at !== undefined ? { at } : {}), ...skipped }
  }

  private pushPrompt(
    frame: NonNullable<ReturnType<typeof classifyUserFrame>>,
    obj: TranscriptFrame,
    at: number | undefined,
    opensTurn = false
  ): void {
    const last = this.items[this.items.length - 1]
    if (frame.onlyImages && last?.kind === 'user') {
      last.text = `${last.text}\n${frame.text}`
      return
    }
    if (opensTurn) this.settleWork()
    const item = promptItem(frame, at, promptId(obj))
    if (typeof obj.uuid === 'string') item.checkpointUuid = obj.uuid
    this.items.push(item)
    if (opensTurn) this.openWork(at)
    else if (this.work) {
      this.work.userIdx = this.items.length - 1
      this.touchWork(at)
    }
  }

  private pushWake(woke: WakeTask[], id: string, at: number | undefined): void {
    const tasks = woke.map((t) => this.timedWake(t, at))
    const last = this.items[this.items.length - 1]
    if (last?.kind === 'wake') {
      last.tasks.push(...tasks)
      return
    }
    this.settleWork()
    this.items.push({ kind: 'wake', id, tasks, ...(at !== undefined ? { at } : {}) })
    this.openWork(at)
  }

  private notePhases(tool: string, id: string, script: unknown): void {
    if (tool === 'Workflow' && typeof script === 'string') this.workflowPhases.set(id, parseWorkflowMeta(script).phases.length)
  }

  private timedWake(t: WakeTask, at: number | undefined): WakeTask {
    const start = t.toolUseId ? this.toolUseAt.get(t.toolUseId) : undefined
    const phases = t.toolUseId ? this.workflowPhases.get(t.toolUseId) : undefined
    const timed = t.durationMs !== undefined || start === undefined || at === undefined ? t : { ...t, durationMs: at - start }
    return phases ? { ...timed, phases } : timed
  }

  private openWork(at: number | undefined): void {
    this.planIdx = -1
    this.work = { userIdx: this.items.length - 1, tally: new TurnWorkTally(at) }
  }

  private touchWork(at: number | undefined): void {
    this.work?.tally.touch(at)
  }

  private settleWork(): void {
    const item = this.work && this.items[this.work.userIdx]
    const work = this.work?.tally.work()
    this.work = null
    if (work && (item?.kind === 'user' || item?.kind === 'wake')) item.work = work
  }

  public finish(): void {
    this.settleWork()
  }

  private setPlan(steps: PlanStep[], toolUseId: string): void {
    const cur = this.items[this.planIdx]
    if (cur?.kind === 'plan') cur.steps = steps
    else this.planIdx = this.items.push({ kind: 'plan', id: `${toolUseId}:plan`, steps }) - 1
  }

  private pushText(id: string, obj: TranscriptFrame, text: string, at: number | undefined): void {
    if (!obj.isApiErrorMessage && obj.error === undefined) return this.pushAssistant(id, text, at)
    const wall = obj.error === 'rate_limit' && !text.startsWith('API Error') ? { planLimit: true as const } : {}
    this.items.push({ kind: 'notice', id, notice: { kind: 'failed', failure: claudeFailure(text), message: text, ...wall } })
    stopPlanItem(this.items[this.planIdx])
  }


  private pushAssistant(id: string, text: string, at?: number, compact?: CompactFacts): void {
    const item: HistoryItem = { kind: 'assistant', id, text, ...(at !== undefined ? { at } : {}) }
    this.items.push(compact ? { ...item, compact } : item)
  }

  public onSystemFrame(obj: TranscriptFrame): void {
    if (obj.subtype !== 'compact_boundary') return
    const facts = replayedCompaction(obj.compactMetadata)
    this.boundary = typeof obj.uuid === 'string' ? { ...facts, checkpointUuid: obj.uuid } : facts
  }

  private restorePartial(interruptedMessageId: unknown, at?: number): void {
    if (typeof interruptedMessageId !== 'string') return
    const text = this.sidecars.partials[interruptedMessageId]
    if (text && !this.persistedIds.has(interruptedMessageId))
      this.pushAssistant(blockItemId(interruptedMessageId, 0), text, at)
  }
}

function applyResult(
  items: HistoryItem[],
  actionIndex: Map<string, number>,
  block: FrameContentBlock,
  denied: boolean
): void {
  const idx = actionIndex.get(block.tool_use_id ?? '')
  if (idx === undefined) return
  const item = items[idx]
  if (!item || item.kind !== 'action') return
  const text = extractText(block.content)
  item.card.status = block.is_error ? 'error' : 'done'
  if (block.is_error) {
    delete item.card.resultLabel
    if (text && !denied) item.output = text
  } else {
    const label = resultLabel(item.card.kind, text)
    if (label !== undefined) item.card.resultLabel = label
    else delete item.card.resultLabel
    const images = imageDataUrls(block.content)
    if (images.length) item.card.images = images
    if (text && showsOutput(item.card.kind)) {
      item.output =
        item.card.kind === 'task' && item.output
          ? `${item.output}\n\nResult:\n${text}`
          : text
    }
  }
}

function replayedCompaction(meta: TranscriptFrame['compactMetadata']): CompactFacts | undefined {
  if (!meta) return undefined
  const { trigger, preTokens } = meta
  if (typeof preTokens !== 'number' && trigger !== 'auto') return undefined
  return {
    ...(trigger === 'auto' ? { initiator: 'auto' as const } : {}),
    ...(typeof preTokens === 'number' ? { preTokens } : {})
  }
}
