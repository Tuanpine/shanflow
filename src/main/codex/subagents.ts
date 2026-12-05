// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { codexModelId } from '@shared/codex'
import type { ActionCard, ActionStatus, AgentEvent, TaskEndStatus, TaskUsage } from '@shared/protocol'
import { logger } from '../platform/logger'
import type { ItemCompletion } from './cards'
import { isToolItem } from './child-items'
import type { SpawnInfo, SubAgentsHost, SubAgentsPort } from './features'
import type { KnownChild } from './known-children'
import type { ServerNotification } from './server/protocol/ServerNotification'
import type { Turn } from './server/protocol/v2/Turn'
import { childTurnOutcome, spawnTitle } from './subagent-cards'
import { announcement, knownOf, newTask, type Task } from './subagent-task'

export const HEARTBEAT_MS = 1_000
export const KEEP_ALIVE_MS = 30_000

const END_STATUS: Record<'completed' | 'failed' | 'interrupted', TaskEndStatus> = {
  completed: 'completed',
  failed: 'failed',
  interrupted: 'stopped'
}

const INTERRUPTED = { status: 'error', resultLabel: 'interrupted' } as const

const log = logger('codex/subagents')

const errorText = (err: unknown): string => (err instanceof Error ? err.message : String(err))

export class SubAgents implements SubAgentsPort {
  private readonly tasks = new Map<string, Task>()
  private readonly stopped = new Set<string>()
  private disposed = false
  private background = false

  public constructor(private readonly host: SubAgentsHost) {}

  public spawned(spawn: SpawnInfo): void {
    if (this.tasks.has(spawn.childThreadId)) return
    const prompt = spawn.item.type === 'collabAgentToolCall' && spawn.item.prompt ? spawn.item.prompt : undefined
    const task = this.register(spawn, { spawner: spawn.spawnerThreadId, title: spawnTitle(spawn.item), prompt })
    if (task.hidden) return
    this.announce(task)
    task.read = this.describe(task)
  }

  public reengaged(spawn: SpawnInfo): void {
    if (this.tasks.has(spawn.childThreadId)) return
    const known = this.host.known.get(spawn.childThreadId) ?? { spawner: spawn.spawnerThreadId, title: spawnTitle(spawn.item) }
    const task = this.register(spawn, known)
    task.ended = true
    task.rejoined = !task.hidden
  }

  public parentFrame(n: ServerNotification): void {
    this.activityEnd(n)
  }

  public childFrame(n: ServerNotification, threadId: string): void {
    this.activityEnd(n)
    const task = this.tasks.get(threadId)
    if (!task || task.hidden || (task.rejoined && n.method !== 'turn/started')) return
    switch (n.method) {
      case 'turn/started':
        return this.turnStarted(task, n.params.turn.id)
      case 'turn/completed':
        return this.turnCompleted(task, n.params.turn)
      case 'thread/tokenUsage/updated':
        task.tokens = n.params.tokenUsage.total.totalTokens
        return this.beat(task)
      default:
        this.emitAll(task.items.accept(n, this.host.latched()))
        if ((n.method === 'item/started' || n.method === 'item/completed') && isToolItem(n.params.item)) this.beat(task)
        this.keepAlive(task)
    }
  }

  public openCards(): string[] {
    return [...this.tasks.values()].flatMap((task) => task.items.openCards())
  }

  public settleStopped(): void {
    for (const task of this.tasks.values()) {
      if (task.ended) continue
      this.emitAll(task.items.settle('interrupted'))
      this.end(task, { actionId: task.id, output: '', ...INTERRUPTED }, 'stopped', '')
    }
  }

  public handOff(): void {
    if (this.background) return
    this.background = true
    for (const task of this.tasks.values()) if (!task.hidden && !task.ended) this.backgrounded(task)
  }

  private register(spawn: SpawnInfo, known: KnownChild): Task {
    const task = newTask(this.host, spawn, known)
    this.tasks.set(task.id, task)
    if (this.stopped.has(task.spawner)) this.stopped.add(task.id)
    this.host.known.remember(task.id, knownOf(task))
    return task
  }

  private announce(task: Task): void {
    this.emitAll(announcement(this.host.sessionId, task))
    if (this.background) this.backgrounded(task)
  }

  private backgrounded(task: Task, isBackgrounded = true): void {
    this.host.emit({ type: 'task.updated', sessionId: this.host.sessionId, taskId: task.id, patch: { isBackgrounded } })
  }

  public stop(taskId: string): Promise<void> {
    if (!this.tasks.has(taskId)) {
      log.info(`per-task Stop of ${taskId}: not a sub-agent of this run`)
      return Promise.resolve()
    }
    const subtree = this.subtree(taskId)
    for (const id of subtree) this.stopped.add(id)
    const inside = new Set(subtree)
    return this.host.stopSubtree(subtree, this.host.liveChildTurns().filter((t) => inside.has(t.threadId)))
  }

  public dispose(): void {
    this.disposed = true
    for (const task of this.tasks.values()) this.clearKeepAlive(task)
  }

  private async describe(task: Task): Promise<boolean> {
    const server = this.host.server()
    if (!server || this.disposed) return false
    try {
      const { thread } = await server.rpc.request('thread/read', { threadId: task.id })
      task.model = thread.model ? codexModelId(thread.model) : undefined
      task.agentType = thread.agentNickname ?? thread.agentRole ?? undefined
      this.host.known.remember(task.id, knownOf(task))
      if (task.agentType === undefined || this.disposed) return true
      task.card = { ...task.card, agentType: task.agentType }
      this.host.emit({ type: 'action.started', sessionId: this.host.sessionId, action: task.card })
      return true
    } catch (err) {
      log.debug(`thread/read of sub-agent ${task.id} failed: ${errorText(err)}`)
      return false
    }
  }

  private describeAgain(task: Task): void {
    const first = task.read
    task.read = undefined
    void first?.then((ok) => ok || this.describe(task))
  }

  private activityEnd(n: ServerNotification): void {
    if (n.method !== 'item/completed' || n.params.item.type !== 'subAgentActivity') return
    const { kind, agentThreadId } = n.params.item
    const task = this.tasks.get(agentThreadId)
    if (!task || task.hidden || task.ended || task.card.status !== 'running') return
    if (kind === 'completed') this.setCard(task, 'done')
    else if (kind === 'interrupted') this.setCard(task, INTERRUPTED.status, INTERRUPTED.resultLabel)
  }

  private turnStarted(task: Task, turnId: string): void {
    if (this.stopped.has(task.id)) {
      void this.host.stopSubtree([task.id], [{ threadId: task.id, turnId }])
      return
    }
    if (task.rejoined) return this.rejoin(task)
    this.describeAgain(task)
    if (!task.ended) return
    task.ended = false
    this.host.emit({ type: 'task.updated', sessionId: this.host.sessionId, taskId: task.id, patch: { status: 'running' } })
    this.setCard(task, 'running')
  }

  private rejoin(task: Task): void {
    task.rejoined = false
    task.ended = false
    this.announce(task)
    if (!this.background) this.backgrounded(task, false)
    if (task.agentType === undefined) task.read = this.describe(task)
  }

  private turnCompleted(task: Task, turn: Turn): void {
    const outcome = childTurnOutcome(task.id, turn)
    if (task.ended || !outcome || turn.status === 'inProgress') return
    this.emitAll(task.items.settle(turn.status))
    const summary = turn.status === 'completed' ? (task.items.lastAnswer() ?? '') : turn.status === 'failed' ? (outcome.resultLabel ?? '') : ''
    this.end(task, outcome, END_STATUS[turn.status], summary)
  }

  private end(task: Task, outcome: ItemCompletion, status: TaskEndStatus, summary: string): void {
    task.ended = true
    this.clearKeepAlive(task)
    if (task.card.status !== outcome.status || task.card.resultLabel !== outcome.resultLabel) this.setCard(task, outcome.status, outcome.resultLabel)
    const { sessionId } = this.host
    this.host.emit({ type: 'task.notification', sessionId, taskId: task.id, toolUseId: task.id, status, summary, outputFile: '', usage: this.usage(task) })
  }

  private setCard(task: Task, status: ActionStatus, resultLabel?: string): void {
    const label = resultLabel !== undefined ? { resultLabel } : {}
    const stale = resultLabel === undefined && task.card.resultLabel !== undefined
    const card: ActionCard = { ...task.card, status }
    delete card.resultLabel
    task.card = { ...card, ...label }
    const { sessionId } = this.host
    if (stale) this.host.emit({ type: 'action.started', sessionId, action: task.card })
    else this.host.emit({ type: 'action.updated', sessionId, actionId: task.id, status, ...label })
  }

  private beat(task: Task, force = false): void {
    const now = Date.now()
    if (task.ended || this.disposed || (!force && now - task.beatAt < HEARTBEAT_MS)) return
    task.beatAt = now
    const { lastToolName } = task.items.toolStats()
    this.host.emit({
      type: 'task.progress',
      sessionId: this.host.sessionId,
      taskId: task.id,
      toolUseId: task.id,
      description: task.title,
      usage: this.usage(task),
      ...(task.agentType !== undefined ? { subagentType: task.agentType } : {}),
      ...(lastToolName !== undefined ? { lastToolName } : {}),
      ...(task.model !== undefined ? { model: task.model } : {})
    })
  }

  private keepAlive(task: Task): void {
    if (task.keepAlive || task.ended || !this.openCommand(task)) return
    task.keepAlive = setInterval(() => {
      if (task.ended || this.disposed || !this.openCommand(task)) this.clearKeepAlive(task)
      else this.beat(task, true)
    }, KEEP_ALIVE_MS)
  }

  private openCommand(task: Task): boolean {
    return this.host.ledger.openIn([task.id]).length > 0
  }

  private clearKeepAlive(task: Task): void {
    clearInterval(task.keepAlive)
    task.keepAlive = undefined
  }

  private usage(task: Task): TaskUsage {
    return { totalTokens: task.tokens, toolUses: task.items.toolStats().toolUses, durationMs: Math.max(0, Date.now() - task.atMs) }
  }

  private subtree(taskId: string): string[] {
    const out = [taskId]
    for (let i = 0; i < out.length; i++) {
      for (const t of this.tasks.values()) if (t.spawner === out[i] && !out.includes(t.id)) out.push(t.id)
    }
    return out
  }

  private emitAll(events: AgentEvent[]): void {
    for (const e of events) this.host.emit(e)
  }
}
