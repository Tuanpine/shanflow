// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { AgentNames } from '../../agent-names'
import { diffFromToolUse } from '../../history/history-diff'
import {
  cardDetail,
  classify,
  isToolDenial,
  label,
  pickPath,
  resultLabel,
  showsOutput,
  summarize,
  taskCardFields,
  extractText
} from '../../tool-format'
import { isDestructive, isEgress } from '../../tool-danger'
import { TaskPlanAccumulator, imageDataUrls, shownPlans, type TaskMap } from '../../transcript'
import { capScript, parseWorkflowMeta } from '../../transcript'
import type { ActionMeta, StartTurnParams } from '../types'
import type { ActionKind, ActionStatus, PlanStep } from '@shared/protocol'

interface EarlyOpen {
  kind: ActionKind
  tool: string
  buf: string
  pathSent: boolean
}

const PATH_KINDS: ReadonlySet<ActionKind> = new Set<ActionKind>(['read', 'write', 'edit'])

function leadingFilePath(partialJson: string): string | undefined {
  const m = /"(?:file_path|notebook_path)"\s*:\s*"([^"]*)"/.exec(partialJson)
  return m?.[1] || undefined
}

export interface ToolUseBlock {
  type: string
  id: string
  name: string
  input?: Record<string, unknown>
}

function emitsResultText(kind: ActionKind, status: ActionStatus, text: string, denied: boolean): boolean {
  return text.length > 0 && (showsOutput(kind) || (status === 'error' && !denied))
}

function metaFor(kind: ActionKind, block: ToolUseBlock): ActionMeta {
  const filePath = pickPath(block.input)
  if (kind !== 'edit' && kind !== 'write') return { kind, filePath }
  return { kind, filePath, editTool: { name: block.name, input: block.input ?? {} } }
}
export interface ToolResultBlock {
  type: string
  tool_use_id: string
  content?: unknown
  is_error?: boolean
}

export interface ActionDeps {
  emit: StartTurnParams['emit']
  sessionId: string
  cwd: string
  taskMap: TaskMap
  onExitPlanModeResolved?: StartTurnParams['onExitPlanModeResolved']
}

export class ActionTracker {
  private readonly actionMeta = new Map<string, ActionMeta>()
  private readonly earlyOpened = new Map<string, EarlyOpen>()
  private plan = new TaskPlanAccumulator()
  private readonly exitPlanInputs = new Map<string, string>()
  private readonly agentNames = new AgentNames()

  constructor(private readonly deps: ActionDeps) {
    this.seedPlan(deps.taskMap, undefined)
  }

  public seedPlan(taskMap: TaskMap, list: PlanStep[] | undefined): void {
    this.plan = new TaskPlanAccumulator(taskMap, list)
    if (list) shownPlans.set(this.deps.sessionId, list)
    else shownPlans.delete(this.deps.sessionId)
  }

  private get sessionId(): string {
    return this.deps.sessionId
  }

  clear(): void {
    this.sweepEarlyOpen()
    this.actionMeta.clear()
    this.plan.clearPending()
    this.agentNames.clearPending()
    this.exitPlanInputs.clear()
  }

  public openIds(): string[] {
    return [...this.actionMeta.keys()]
  }

  public sweepEarlyOpen(): void {
    for (const id of this.earlyOpened.keys())
      this.deps.emit({ type: 'action.dropped', sessionId: this.sessionId, actionId: id })
    this.earlyOpened.clear()
  }

  public onToolStart(name: string, id: string): void {
    if (TaskPlanAccumulator.isPlanTool(name) || name === 'Workflow' || name === 'ExitPlanMode') return
    const kind = classify(name)
    this.earlyOpened.set(id, { kind, tool: name, buf: '', pathSent: false })
    this.deps.emit({
      type: 'action.started',
      sessionId: this.sessionId,
      action: { id, kind, name: label(name), tool: name, subtitle: '', destructive: false, status: 'running' }
    })
  }

  public onToolInput(id: string, chunk: string): void {
    const open = this.earlyOpened.get(id)
    if (!open || open.pathSent || !PATH_KINDS.has(open.kind)) return
    open.buf += chunk
    const path = leadingFilePath(open.buf)
    if (!path) return
    open.pathSent = true
    this.deps.emit({
      type: 'action.started',
      sessionId: this.sessionId,
      action: {
        id,
        kind: open.kind,
        name: label(open.tool),
        tool: open.tool,
        subtitle: summarize(open.tool, { file_path: path }, this.agentNames.resolve),
        destructive: false,
        status: 'running'
      }
    })
  }

  private stashExitPlan(block: ToolUseBlock): boolean {
    if (block.name !== 'ExitPlanMode') return false
    this.earlyOpened.delete(block.id)
    this.exitPlanInputs.set(block.id, typeof block.input?.plan === 'string' ? block.input.plan : '')
    return true
  }

  onToolUse(block: ToolUseBlock, parentId: string | undefined): void {
    if (this.stashExitPlan(block)) return
    if (parentId !== undefined && TaskPlanAccumulator.isPlanTool(block.name)) return
    const plan = this.plan.onToolUse(block.name, block.id, block.input)
    if (plan.handled) {
      if (plan.steps) this.deps.emit({ type: 'plan.updated', sessionId: this.sessionId, steps: plan.steps })
      return
    }

    this.earlyOpened.delete(block.id)
    const kind = classify(block.name)
    this.actionMeta.set(block.id, metaFor(kind, block))
    this.agentNames.onToolUse(block.name, block.id, block.input)
    this.deps.emit({
      type: 'action.started',
      sessionId: this.sessionId,
      action: {
        id: block.id,
        kind,
        name: label(block.name),
        tool: block.name,
        subtitle: summarize(block.name, block.input, this.agentNames.resolve),
        ...cardDetail(block.name, block.input, this.agentNames.resolve),
        destructive: isDestructive(block.name, block.input ?? {}),
        status: 'running',
        ...(isEgress(block.name, block.input ?? {}) ? { egress: true } : {}),
        ...(parentId !== undefined ? { parentId } : {}),
        ...taskCardFields(kind, block.input)
      }
    })
    if (kind === 'message') {
      const body = typeof block.input?.message === 'string' ? block.input.message : ''
      if (body) this.deps.emit({ type: 'output.delta', sessionId: this.sessionId, actionId: block.id, chunk: body })
    }
    if (block.name === 'Workflow') this.emitWorkflowPlan(block)
  }

  private emitWorkflowPlan(block: ToolUseBlock): void {
    const script = typeof block.input?.script === 'string' ? block.input.script : undefined
    const meta = parseWorkflowMeta(script ?? '')
    const name = meta.name ?? (typeof block.input?.name === 'string' ? block.input.name : undefined)
    const description =
      meta.description ??
      (typeof block.input?.description === 'string' ? block.input.description : undefined)
    this.deps.emit({
      type: 'workflow.plan',
      sessionId: this.sessionId,
      toolUseId: block.id,
      phases: meta.phases,
      declared: meta.declared,
      ...(name !== undefined ? { name } : {}),
      ...(description !== undefined ? { description } : {}),
      ...(script !== undefined ? { script: capScript(script) } : {})
    })
  }

  private resolveExitPlan(actionId: string): boolean {
    const exitPlan = this.exitPlanInputs.get(actionId)
    if (exitPlan === undefined) return false
    this.exitPlanInputs.delete(actionId)
    this.deps.onExitPlanModeResolved?.(actionId, exitPlan)
    return true
  }

  private planResult(block: ToolResultBlock, toolUseResult: unknown): boolean {
    const plan = this.plan.onToolResult(block.tool_use_id, toolUseResult, block.content, block.is_error === true)
    if (!plan.handled) return false
    if (this.plan.list) shownPlans.set(this.sessionId, this.plan.list)
    if (plan.steps) this.deps.emit({ type: 'plan.updated', sessionId: this.sessionId, steps: plan.steps })
    return true
  }

  onToolResult(block: ToolResultBlock, toolUseResult: unknown): void {
    const actionId = block.tool_use_id
    if (this.resolveExitPlan(actionId) || this.planResult(block, toolUseResult)) return
    const meta = this.actionMeta.get(actionId)
    if (!meta) return
    this.actionMeta.delete(actionId)
    const text = extractText(block.content)
    this.agentNames.onToolResult(actionId, text)

    const status = block.is_error ? 'error' : 'done'
    if (emitsResultText(meta.kind, status, text, isToolDenial(toolUseResult))) {
      this.deps.emit({ type: 'output.delta', sessionId: this.sessionId, actionId, chunk: text })
    }

    const resultLabelValue = status === 'error' ? undefined : resultLabel(meta.kind, text)
    const images = status === 'error' ? [] : imageDataUrls(block.content)
    this.deps.emit({
      type: 'action.updated',
      sessionId: this.sessionId,
      actionId,
      status,
      ...(resultLabelValue !== undefined ? { resultLabel: resultLabelValue } : {}),
      ...(images.length ? { images } : {})
    })

    if (status === 'done' && meta.editTool && meta.filePath) {
      const change = diffFromToolUse(meta.editTool.name, meta.editTool.input, this.deps.cwd)
      if (change) this.deps.emit({ type: 'diff.ready', sessionId: this.sessionId, actionId, change })
    }
  }
}
