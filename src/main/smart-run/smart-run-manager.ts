// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { SCHEMA_VERSION, type QuitProcess, type SmartRunPatch, type SmartRunView, type SmartRunWorktree } from '@shared/protocol'
import type { SmartRunStore, SmartRunRecord } from './smart-run-store'
import { SmartRunStdin } from './smart-run-stdin'
import { SmartRunNarrative } from './smart-run-narrative'
import { SmartRunEngine, DIAG_TAIL_CAP } from './smart-run-engine'
import { NodeStepSpawner } from './node-step-spawner'
import { openReply, type ReplyFields } from './smart-run-reply'
import { asksOf, stepsLookRisky } from './risk'
import { typeOfContract } from './run-type'
import type { AgentFrame, SmartRunAgentHooks, SmartRunAnalysis } from './advisor'
import { fenced, outputText } from './run-output-text'
import type { SmartRunDeps } from './smart-run-types'

export { fallbackAnswers } from './smart-run-stdin'
export type { SmartRunDeps, LiveRun } from './smart-run-types'

export class SmartRunManager {
  private readonly analyzing = new Map<string, AbortController>()
  private readonly queues = new Map<string, Promise<void>>()

  private readonly stdin: SmartRunStdin
  private readonly narrative: SmartRunNarrative
  private readonly engine: SmartRunEngine

  public constructor(
    private readonly store: SmartRunStore,
    private readonly deps: SmartRunDeps
  ) {
    this.stdin = new SmartRunStdin({
      emit: (e) => this.deps.emit(e),
      snapshot: (projectId) => this.snapshot(projectId),
      isCurrent: (runId, entry) => this.engine.getLive(runId) === entry,
      recordRelayedAnswer: (entry, text) => {
        entry.tail = (entry.tail + text + '\n').slice(-DIAG_TAIL_CAP)
      },
      helperModel: () => this.deps.helperModel(),
      proposeAnswers: (model, prompt, tail) => this.deps.proposeAnswers(model, prompt, tail)
    })
    this.narrative = new SmartRunNarrative({
      emit: (e) => this.deps.emit(e),
      snapshot: (projectId) => this.snapshot(projectId),
      isLive: (runId) => this.engine.isLive(runId),
      getRun: (runId) => this.store.get(runId),
      updateRun: (runId, patch) => void this.store.update(runId, patch),
      getProjectPath: (projectId) => this.deps.getProjectPath(projectId),
      helperModel: () => this.deps.helperModel(),
      hooks: (run) => this.agentHooks(run),
      steer: this.deps.steer,
      diagnose: this.deps.diagnose
    })
    this.engine = new SmartRunEngine(store, {
      stdin: this.stdin,
      narrative: this.narrative,
      spawner: deps.spawner ?? new NodeStepSpawner(),
      resolveEnv: deps.resolveEnv,
      usage: deps.usage,
      emit: (e) => this.deps.emit(e),
      snapshot: (projectId) => this.snapshot(projectId)
    })
  }

  public list(projectId: string): SmartRunView[] {
    return this.store.list(projectId).map((r) => this.view(r))
  }

  public liveCount(): number {
    return this.engine.liveRuns().length
  }

  public liveProcesses(): QuitProcess[] {
    return this.engine.liveRuns().map(([runId, e]) => ({
      kind: 'run',
      runId,
      projectId: e.record.projectId,
      name: e.record.name,
      ...(e.steps.length > 1 && { step: { at: e.stepIndex + 1, of: e.steps.length } }),
      stops: !!e.record.stop
    }))
  }

  public create(projectId: string, name: string, description: string, worktree?: SmartRunWorktree): { runId: string } {
    const run = this.store.create(projectId, name.trim() || 'New run', description.trim(), worktree)
    this.startAnalysis(run, name.trim())
    return { runId: run.id }
  }

  public update(runId: string, patch: SmartRunPatch): void {
    const existing = this.store.get(runId)
    if (!existing) return
    const type = patch.steps?.length && patch.steps.at(-1) !== existing.steps.at(-1) ? typeOfContract(patch.steps) : undefined
    const rearm = existing.lastResult && patch.steps && patch.steps.join('\n') !== existing.steps.join('\n')
    const run = this.store.update(runId, {
      ...patch,
      ...(type ? { type } : {}),
      ...(patch.steps ? { risk: existing.risk || stepsLookRisky(patch.steps) } : {}),
      ...(rearm ? { lastResult: { ...existing.lastResult!, stepStates: [], stepDurations: [] } } : {})
    })
    if (run) this.snapshot(run.projectId)
  }

  public async delete(runId: string): Promise<void> {
    const run = this.store.get(runId)
    if (!run) return
    this.analyzing.get(runId)?.abort()
    if (this.engine.isLive(runId)) await this.engine.stop(runId)
    this.store.delete(runId)
    this.engine.forget(runId)
    this.queues.delete(runId)
    this.narrative.forget(runId)
    this.stdin.forget(runId)
    this.snapshot(run.projectId)
  }

  public reanalyze(runId: string): void {
    const run = this.store.get(runId)
    if (!run || this.engine.isLive(runId) || this.analyzing.has(runId)) return
    this.startAnalysis(run, run.name)
  }

  public worktreeAdded(projectId: string, worktree: SmartRunWorktree): void {
    this.store.copyTo(projectId, worktree)
    this.snapshot(projectId)
  }

  public async worktreeRemoved(projectId: string, path: string): Promise<void> {
    const runs = this.store.list(projectId).filter((r) => r.worktree?.path === path)
    await Promise.all(runs.map((r) => this.delete(r.id)))
  }

  public async run(runId: string): Promise<void> {
    const reading = this.engine.envReady()
    if (reading) await reading
    const run = this.store.get(runId)
    if (!run || this.analyzing.has(runId)) return
    const cwd = this.folderOf(run)
    if (cwd) this.engine.run(runId, cwd)
  }

  public restart(runId: string): Promise<void> {
    return this.engine.restart(runId)
  }

  public async stop(runId: string): Promise<void> {
    const authoring = this.analyzing.get(runId)
    if (authoring) {
      authoring.abort()
      return
    }
    await this.engine.stop(runId)
  }

  public steer(runId: string, text: string): Promise<void> {
    return this.enqueue(runId, () => this.narrative.steer(runId, text))
  }

  public answer(runId: string, text: string): void {
    this.engine.answer(runId, text)
  }

  public disposeAll(): void {
    this.engine.disposeAll()
  }

  private folderOf(run: SmartRunRecord): string | undefined {
    return run.worktree?.path ?? this.deps.getProjectPath(run.projectId)
  }

  private view(r: SmartRunRecord): SmartRunView {
    const entry = this.engine.getLive(r.id)
    return {
      id: r.id,
      projectId: r.projectId,
      ...(r.worktree && { worktree: r.worktree }),
      name: r.name,
      description: r.description,
      type: r.type,
      steps: r.steps,
      stop: r.stop,
      consequence: r.consequence,
      risk: r.risk || stepsLookRisky(r.steps),
      ...asksAndAllowed(r),
      status: this.statusOf(r.id),
      stepStates: entry ? [...entry.stepStates] : (r.lastResult?.stepStates ?? []),
      ...(entry
        ? { startedAt: entry.startedAt, cwd: entry.cwd, stepDurations: [...entry.stepDurations], stepStartedAt: entry.stepStartedAt }
        : {}),
      ...(entry?.service ? { service: entry.service } : {}),
      ...(entry?.awaitingPrompt ? { awaitingInput: { prompt: entry.awaitingPrompt } } : {}),
      ...(r.lastResult !== undefined ? { lastResult: r.lastResult } : {}),
      schemaVersion: SCHEMA_VERSION
    }
  }

  private statusOf(runId: string): SmartRunView['status'] {
    if (this.analyzing.has(runId)) return 'analyzing'
    if (this.engine.isLive(runId)) return 'running'
    const last = this.store.get(runId)?.lastResult
    if (!last) return 'idle'
    if (last.stopped) return 'stopped'
    return last.ok ? 'success' : 'failed'
  }

  private snapshot(projectId: string): void {
    this.deps.emit({ type: 'smartrun.list', projectId, runs: this.list(projectId) })
  }

  private enqueue(runId: string, task: () => Promise<void>): Promise<void> {
    const next = (this.queues.get(runId) ?? Promise.resolve()).then(task)
    this.queues.set(runId, next.catch(() => undefined))
    return next
  }

  private startAnalysis(run: SmartRunRecord, userName: string): void {
    this.analyzing.set(run.id, new AbortController())
    this.snapshot(run.projectId)
    void this.enqueue(run.id, () => this.runAnalysis(run.projectId, run.id, userName))
  }

  private async runAnalysis(projectId: string, runId: string, userName: string): Promise<void> {
    const say = openReply((e) => this.deps.emit(e), { projectId, runId }, 'analysis')
    const abort = this.analyzing.get(runId) ?? new AbortController()
    const result = await this.analyze(runId, abort.signal, say)
    this.analyzing.delete(runId)
    if (this.store.get(runId)) {
      if (result?.steps?.length) this.recordAnalysis(runId, result.steps, result, userName)
      this.snapshot(projectId)
    }
    say({ done: true, ...analysisClose(result, abort.signal.aborted) })
  }

  private analyze(
    runId: string,
    signal: AbortSignal,
    onFrame: (frame: AgentFrame) => void
  ): Promise<SmartRunAnalysis | null> {
    const run = this.store.get(runId)
    const path = run && this.folderOf(run)
    if (!run || !path || signal.aborted) return Promise.resolve(null)
    const brief = { name: run.name, description: run.description }
    return this.deps.analyze(path, this.deps.helperModel(), brief, onFrame, signal)
  }

  private agentHooks(run: SmartRunRecord): SmartRunAgentHooks {
    return {
      readOutput: (step) => outputText(this.engine.outputOf(run.id), step),
      putInMessageBox: (text, output) => {
        const body = output ? fenced(text) : text.trim()
        this.deps.emit({ type: 'smartrun.compose', projectId: run.projectId, runId: run.id, text: body })
        return text.trim().split('\n').length
      }
    }
  }

  private recordAnalysis(runId: string, steps: string[], result: SmartRunAnalysis, userName: string): void {
    this.store.update(runId, {
      ...(userName ? {} : { name: result.name ?? 'Run' }),
      steps,
      type: result.type ?? typeOfContract(steps, result.consequence),
      stop: result.stop ?? '',
      consequence: result.consequence ?? '',
      risk: result.risk === true || stepsLookRisky(steps),
      gates: result.gates ?? []
    })
  }
}

function asksAndAllowed(r: SmartRunRecord): Pick<SmartRunView, 'asks' | 'allowed'> {
  const asks = asksOf(r)
  return { ...(asks.length ? { asks } : {}), ...(r.allowed.length ? { allowed: r.allowed } : {}) }
}

function analysisClose(result: SmartRunAnalysis | null, cancelled: boolean): ReplyFields {
  if (cancelled) return { delta: '\n\n■ analysis stopped — the sheet is unchanged.' }
  if (!result) return { error: 'Analysis failed — type the command in the steer box.' }
  return !result.steps?.length && result.candidates ? { candidates: result.candidates } : {}
}
