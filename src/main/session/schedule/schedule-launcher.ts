// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { existsSync } from 'fs'
import type {
  AgentEngine,
  AgentEvent,
  EngineState,
  HistoryPage,
  IsolationSetup,
  OptionOverrides,
  RunWhy,
  ScheduledRun,
  ScheduledTask,
  ScheduleNote,
  Session,
  SessionId
} from '@shared/protocol'
import { ownsWorktree } from '@shared/protocol'
import { modelEngine, sessionEngine } from '@shared/codex'
import { engineDefaults } from '@shared/options'
import { parseProviderModel } from '@shared/providers'
import type { Ports, ProjectDefaults, RepeatSessionInfo, RepeatSessionState, RunSession, ScheduleLauncher } from '../../ports'
import { buildRepeatFrame, buildRunFrame, scheduledNest, sendsUnframed } from '../../transcript'
import { RUN_LOG_CAP } from '../../schedule/run-log'
import { logger } from '../../platform/logger'
import { planWorktree } from '../lineage/start-planner'
import type { SessionLifecycle } from '../session-lifecycle'
import type { TurnConfigResolver } from '../turn/turn-config'
import type { TurnEngine } from '../turn/turn-engine'
import type { WorktreeCoordinator } from '../worktree-coordinator'
import type { UnattendedSessions } from './unattended'

const log = logger('schedule-launcher')

const NOT_GIT = "The project folder isn't a git repository, so the run can't have a worktree of its own."
const CODEX_MISSING: ReadonlySet<EngineState> = new Set(['missing', 'unsupported', 'cant-start'])

export interface ScheduleLauncherDeps {
  ports: Pick<Ports, 'sessionStore' | 'projectStore' | 'settings' | 'codexEngine' | 'usage'>
  lifecycle: Pick<SessionLifecycle, 'createSession' | 'deleteSession' | 'archiveSession'>
  engine: Pick<TurnEngine, 'runTurn' | 'sendPrompt' | 'isRunning'>
  config: Pick<TurnConfigResolver, 'effectiveOptions'>
  worktrees: Pick<WorktreeCoordinator, 'setup' | 'factsFor'>
  unattended: Pick<UnattendedSessions, 'mark'>
  queued: () => string[]
  note: (sessionId: string, note: ScheduleNote) => void
  history: (sessionId: string) => Promise<HistoryPage>
  emit: (event: AgentEvent) => void
  modelSupported?: ((model: string) => boolean) | undefined
}

export class SessionScheduleLauncher implements ScheduleLauncher {
  private codexState: EngineState | undefined
  private codexModels: ReadonlySet<string> | undefined

  public constructor(private readonly deps: ScheduleLauncherDeps) {
    deps.ports.codexEngine?.onAuthChanged((auth) => (this.codexState = auth.state))
  }

  public preflight(task: ScheduledTask): RunWhy | null {
    const project = this.deps.ports.projectStore.getProject(task.projectId)
    if (!project || !existsSync(project.path)) return { kind: 'folder-missing', path: project?.path ?? '' }
    const down = this.engineDown(task.engine ?? 'claude')
    if (down) return down
    return task.model && !this.modelListed(task.model) ? { kind: 'model-unavailable', model: task.model } : null
  }

  public turnRunning(sessionId: string): boolean {
    return this.deps.engine.isRunning(sessionId)
  }

  public sessionState(sessionId: string): RepeatSessionState {
    const session = this.deps.ports.sessionStore.getSession(sessionId)
    if (!session) return 'gone'
    if (session.archived) return 'archived'
    if (this.deps.config.effectiveOptions(session).permissionMode === 'bypass') return 'bypass'
    return this.turnRunning(sessionId) || this.deps.queued().includes(sessionId) ? 'busy' : 'idle'
  }

  public async launchTask(task: ScheduledTask, run: ScheduledRun): Promise<SessionId> {
    const isolation = await this.isolationFor(task)
    const setup = { engine: task.engine ?? 'claude', options: taskOptions(task) }
    const session = await this.deps.lifecycle.createSession(task.projectId, task.name, isolation, setup)
    session.scheduledRun = { taskId: task.id, runId: run.id }
    this.deps.ports.sessionStore.upsertSession(session)
    this.deps.emit({ type: 'sessions.refreshed' })
    this.announce(session.id, task, run, false)
    this.deps.unattended.mark(session.id)
    this.deps.engine.runTurn(session.id, sendsUnframed(task.prompt) ? task.prompt.trim() : buildRunFrame(task, run), {})
    this.deps.ports.usage?.count('schedule.ran')
    return session.id
  }

  public async fireRepeat(task: ScheduledTask, run: ScheduledRun, attended?: boolean): Promise<void> {
    if (task.target.kind !== 'session') throw new Error('Not a repeat.')
    const { sessionId } = task.target
    const logged = task.runs.filter((r) => r.id !== run.id).length
    const runNumber = logged < RUN_LOG_CAP ? logged + 1 : undefined
    const prompt = sendsUnframed(task.prompt) ? task.prompt.trim() : buildRepeatFrame(task, run, runNumber)
    this.announce(sessionId, task, run, true)
    await this.deps.engine.sendPrompt(sessionId, prompt, {}, { delivery: 'fresh' })
    this.deps.ports.usage?.count('schedule.ran')
    if (!attended) this.deps.unattended.mark(sessionId)
  }

  public async retireRun(sessionId: string): Promise<{ removed: boolean; reply?: string | undefined }> {
    const session = this.deps.ports.sessionStore.getSession(sessionId)
    if (!session) return { removed: false }
    const reply = (await this.cleanOwnWorktree(session)) ? await this.lastReply(sessionId) : undefined
    if (reply === undefined) {
      await this.archive(sessionId)
      return { removed: false }
    }
    await this.deps.lifecycle.deleteSession(sessionId, 'auto')
    this.deps.emit({ type: 'sessions.refreshed' })
    return { removed: true, reply }
  }

  public archiveRun(sessionId: string): void {
    this.archive(sessionId).catch((e: unknown) =>
      log.warn(`[${sessionId.slice(0, 8)}] archive failed: ${e instanceof Error ? e.message : String(e)}`)
    )
  }

  public runSessions(taskId: string): RunSession[] {
    return this.deps.ports.sessionStore.listAllSessions().flatMap((s) => {
      const run = s.scheduledRun
      if (run?.taskId !== taskId) return []
      return [{ id: s.id, runId: run.runId, createdAt: s.createdAt, archived: s.archived, continued: !!run.continued }]
    })
  }

  public note(sessionId: string, note: ScheduleNote): void {
    this.deps.note(sessionId, note)
  }

  public projectDefaults(projectId: string, engine?: AgentEngine): ProjectDefaults | undefined {
    const project = this.deps.ports.projectStore.getProject(projectId)
    if (!project) return undefined
    const app = this.deps.ports.settings.getSettings()
    const own = project.settings
    const runsOn = engine ?? modelEngine(own?.model ?? app.model)
    const { model, thinking } = engineDefaults(runsOn, own, app)
    const mode = own?.permissionMode ?? app.permissionMode
    const permissionMode = runsOn === 'codex' && mode === 'plan' ? 'default' : mode
    return { name: project.name, engine: runsOn, model, effort: thinking, permissionMode }
  }

  public repeatSession(sessionId: string): RepeatSessionInfo | undefined {
    const session = this.deps.ports.sessionStore.getSession(sessionId)
    if (!session) return undefined
    const { model, permissionMode } = this.deps.config.effectiveOptions(session)
    return { projectId: session.projectId, title: session.title, engine: sessionEngine(session), model, permissionMode }
  }

  private announce(sessionId: string, task: ScheduledTask, run: ScheduledRun, repeat: boolean): void {
    const nest = scheduledNest(task, run, repeat)
    const from = { title: nest.taskName || 'Repeat', project: '' }
    this.deps.emit({ type: 'message.injected', sessionId, from, body: task.prompt.trim(), nest })
  }

  private async isolationFor(task: ScheduledTask): Promise<IsolationSetup | undefined> {
    if (task.target.kind !== 'new-session' || !task.target.worktree) return undefined
    const project = this.deps.ports.projectStore.getProject(task.projectId)
    if (!project) return undefined
    const setup = await this.deps.worktrees.setup(project)
    if (!setup.isGit) throw new Error(NOT_GIT)
    return planWorktree(setup, task.name)
  }

  private engineDown(engine: AgentEngine): RunWhy | undefined {
    if (engine !== 'codex') return undefined
    const state = this.codexState
    if (!this.deps.ports.codexEngine || (state && CODEX_MISSING.has(state))) return { kind: 'engine-unavailable', engine }
    return state === 'signed-out' || state === 'rejected' ? { kind: 'signed-out', engine } : undefined
  }

  private modelListed(model: string): boolean {
    if (modelEngine(model) === 'codex') return this.codexListed(model)
    if (parseProviderModel(model).provider) return true
    return this.deps.modelSupported?.(model) ?? true
  }

  private codexListed(model: string): boolean {
    void this.deps.ports.codexEngine?.modelEntries().then(
      (models) => {
        if (models.length) this.codexModels = new Set(models.map((m) => m.value))
      },
      () => undefined
    )
    return this.codexModels?.has(model) ?? true
  }

  private async cleanOwnWorktree(session: Session): Promise<boolean> {
    if (!session.worktree || !ownsWorktree(session)) return false
    try {
      const f = await this.deps.worktrees.factsFor(session.worktree)
      return f.uncommittedFiles === 0 && f.untrackedFiles === 0 && f.branchOnlyCommits === 0
    } catch {
      return false
    }
  }

  private async lastReply(sessionId: string): Promise<string | undefined> {
    try {
      const { items } = await this.deps.history(sessionId)
      const reply = items.findLast((it) => it.kind === 'assistant' && !it.compact && !!it.text.trim())
      return reply?.kind === 'assistant' ? reply.text.trim() : undefined
    } catch {
      return undefined
    }
  }

  private async archive(sessionId: string): Promise<void> {
    if (this.deps.ports.sessionStore.getSession(sessionId)?.archived !== false) return
    await this.deps.lifecycle.archiveSession(sessionId)
    this.deps.emit({ type: 'sessions.refreshed' })
  }
}

function taskOptions(task: ScheduledTask): OptionOverrides {
  return {
    ...(task.permissionMode ? { permissionMode: task.permissionMode } : {}),
    ...(task.model ? { model: task.model } : {}),
    ...(task.effort ? { thinking: task.effort } : {})
  }
}
