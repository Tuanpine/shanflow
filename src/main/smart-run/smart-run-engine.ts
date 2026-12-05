// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { SmartRunStore, SmartRunRecord } from './smart-run-store'
import type { LiveRun, SmartRunEngineHost } from './smart-run-types'
import type { StepProcess } from './step-process'
import { scanForAddress, watchService } from './service-watch'
import { missingOnPath } from './preflight'
import { logger } from '../platform/logger'

const slog = logger('smart-run')

const STOP_GRACE_MS = 5_000
const FLUSH_MS = 80
const FLUSH_CAP = 32_768
export const DIAG_TAIL_CAP = 8_000
export { READY_WAIT_MS } from './service-watch'
export const STEP_OUTPUT_CAP = 64_000

export interface RunOutput {
  steps: string[]
  outputs: string[]
}

const ANSI_SEQ = /\x1b\[[0-9;?]*[A-Za-z]/g

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))

export class SmartRunEngine {
  private readonly live = new Map<string, LiveRun>()
  private readonly lastOutput = new Map<string, RunOutput>()
  private shellEnv: NodeJS.ProcessEnv = process.env
  private envReading: Promise<void> | null = null

  public constructor(
    private readonly store: SmartRunStore,
    private readonly host: SmartRunEngineHost
  ) {
    this.readEnv()
  }

  public envReady(): Promise<void> | null {
    if (this.shellEnv === process.env) this.readEnv()
    return this.envReading
  }

  private readEnv(): void {
    this.envReading ??= this.host.resolveEnv?.().then((env) => {
      this.shellEnv = env
      this.envReading = null
    }) ?? null
  }

  public isLive(runId: string): boolean {
    return this.live.has(runId)
  }

  public getLive(runId: string): LiveRun | undefined {
    return this.live.get(runId)
  }

  public liveRuns(): [string, LiveRun][] {
    return [...this.live]
  }

  public outputOf(runId: string): RunOutput | undefined {
    const entry = this.live.get(runId)
    return entry ? { steps: entry.steps, outputs: entry.outputs } : this.lastOutput.get(runId)
  }

  public forget(runId: string): void {
    this.lastOutput.delete(runId)
  }

  public run(runId: string, cwd: string): void {
    const run = this.store.get(runId)
    if (!run || !run.steps.length || this.live.has(runId)) return
    const steps = [...run.steps]
    const entry: LiveRun = {
      record: run,
      steps,
      cwd,
      child: this.spawnStep(run, steps, 0, cwd),
      stepIndex: 0,
      stepStates: steps.map((_, i) => (i === 0 ? 'executing' : 'await')),
      startedAt: Date.now(),
      stepStartedAt: Date.now(),
      stepDurations: [],
      outputs: steps.map(() => ''),
      stopping: false,
      buffer: '',
      tail: '',
      ...(run.type === 'service' ? { service: { state: 'starting' } } : {})
    }
    this.live.set(runId, entry)
    this.watchService(entry)
    this.host.snapshot(run.projectId)
  }

  public async restart(runId: string): Promise<void> {
    const entry = this.live.get(runId)
    if (!entry) return
    await this.stop(runId)
    const deadline = Date.now() + 2_000
    while (this.live.get(runId) === entry && Date.now() < deadline) await sleep(50)
    this.run(runId, entry.cwd)
  }

  public async stop(runId: string): Promise<void> {
    const entry = this.live.get(runId)
    if (!entry || entry.stopping) return
    entry.stopping = true
    this.host.stdin.clear(entry)
    if (entry.record.stop) await this.runStopScript(entry, entry.record.stop)
    else entry.child.interrupt()
    const deadline = Date.now() + STOP_GRACE_MS
    while (this.live.get(runId) === entry && Date.now() < deadline) await sleep(100)
    if (this.live.get(runId) === entry) entry.child.killTree()
  }

  public answer(runId: string, text: string): void {
    const entry = this.live.get(runId)
    if (entry) this.host.stdin.answer(entry, text)
  }

  public disposeAll(): void {
    for (const [runId, entry] of this.live) {
      slog.debug(`disposeAll: reaping run ${runId}`)
      if (entry.flushTimer) clearTimeout(entry.flushTimer)
      if (entry.readyTimer) clearTimeout(entry.readyTimer)
      this.host.stdin.clear(entry)
      if (entry.record.stop) {
        this.host.spawner.launchDetached(entry.record.stop, { cwd: entry.cwd, env: this.stepEnv() })
      }
      entry.child.killTree()
    }
    this.live.clear()
  }

  private spawnStep(
    run: SmartRunRecord,
    steps: readonly string[],
    stepIndex: number,
    cwd: string
  ): StepProcess {
    const command = steps[stepIndex] ?? ''
    const missing = missingOnPath(command, this.shellEnv)
    if (missing) {
      this.host.emit({
        type: 'smartrun.output',
        projectId: run.projectId,
        runId: run.id,
        stepIndex,
        chunk: `⚠ '${missing}' was not found on the run’s PATH — the step may fail\n`
      })
    }
    const proc = this.host.spawner.spawn(command, { cwd, env: this.stepEnv() })
    proc.onOutput((chunk) => this.pushOutput(run.id, proc, chunk))
    proc.onSettled((exitCode) => this.onStepSettled(run.id, proc, exitCode))
    return proc
  }

  private stepEnv(): NodeJS.ProcessEnv {
    return { ...this.shellEnv, PYTHONUNBUFFERED: '1' }
  }

  private current(runId: string, proc: StepProcess): LiveRun | undefined {
    const entry = this.live.get(runId)
    return entry?.child === proc ? entry : undefined
  }

  private onStepSettled(runId: string, proc: StepProcess, exitCode: number | null): void {
    const entry = this.current(runId, proc)
    if (!entry) return
    this.flush(entry)
    this.host.stdin.clear(entry)
    if (entry.stopping) {
      entry.stepStates[entry.stepIndex] = 'stopped'
      this.finish(entry, exitCode, true, false)
    } else if (exitCode === 0 && entry.stepIndex + 1 < entry.steps.length) {
      this.advance(entry)
    } else {
      this.settleRun(entry, exitCode)
    }
  }

  private advance(entry: LiveRun): void {
    const next = entry.stepIndex + 1
    entry.stepStates[entry.stepIndex] = 'complete'
    this.timeStep(entry)
    entry.stepIndex = next
    entry.stepStates[next] = 'executing'
    entry.child = this.spawnStep(entry.record, entry.steps, next, entry.cwd)
    this.watchService(entry)
    this.host.snapshot(entry.record.projectId)
  }

  private watchService(entry: LiveRun): void {
    watchService(entry, () => this.live.get(entry.record.id) === entry, () => this.host.snapshot(entry.record.projectId))
  }

  private settleRun(entry: LiveRun, exitCode: number | null): void {
    const i = entry.stepIndex
    const ok = exitCode === 0 && entry.record.type !== 'service'
    if (ok) {
      entry.stepStates[i] = 'complete'
    } else {
      entry.stepStates[i] = 'failed'
      for (let j = i + 1; j < entry.stepStates.length; j++) entry.stepStates[j] = 'skipped'
    }
    this.finish(entry, exitCode, false, ok)
    if (!ok) {
      void this.host.narrative.diagnose(entry.record.projectId, entry.record.id, entry, exitCode)
    }
  }

  private timeStep(entry: LiveRun): void {
    const now = Date.now()
    entry.stepDurations[entry.stepIndex] = now - entry.stepStartedAt
    entry.stepStartedAt = now
  }

  private finish(entry: LiveRun, exitCode: number | null, stopped: boolean, ok: boolean): void {
    const runId = entry.record.id
    if (entry.readyTimer) clearTimeout(entry.readyTimer)
    this.timeStep(entry)
    this.live.delete(runId)
    this.lastOutput.set(runId, { steps: entry.steps, outputs: entry.outputs })
    const current = this.store.get(runId)
    const matches = current != null && current.steps.join('\n') === entry.steps.join('\n')
    this.store.update(runId, {
      lastResult: {
        ok,
        exitCode,
        at: Date.now(),
        durationMs: Date.now() - entry.startedAt,
        stopped,
        stepStates: matches ? [...entry.stepStates] : [],
        ...(matches ? { stepDurations: [...entry.stepDurations] } : {}),
        cwd: entry.cwd
      }
    })
    this.host.snapshot(entry.record.projectId)
  }

  private async runStopScript(entry: LiveRun, script: string): Promise<void> {
    const proc = this.host.spawner.spawn(script, { cwd: entry.cwd, env: this.stepEnv() })
    const settled = await new Promise<boolean>((resolve) => {
      proc.onSettled(() => resolve(true))
      setTimeout(() => resolve(false), STOP_GRACE_MS).unref()
    })
    if (!settled) proc.killTree()
    this.flush(entry)
    this.host.emit({
      type: 'smartrun.output',
      projectId: entry.record.projectId,
      runId: entry.record.id,
      stepIndex: 'stop',
      chunk: `■ recorded stop script ran (${script})\n`
    })
  }

  private pushOutput(runId: string, proc: StepProcess, chunk: string): void {
    const entry = this.current(runId, proc)
    if (!entry) return
    entry.buffer = (entry.buffer + chunk).slice(-FLUSH_CAP)
    const plain = chunk.replace(ANSI_SEQ, '')
    entry.tail = (entry.tail + plain).slice(-DIAG_TAIL_CAP)
    entry.outputs[entry.stepIndex] = (entry.outputs[entry.stepIndex] + plain).slice(-STEP_OUTPUT_CAP)
    if (scanForAddress(entry, chunk)) this.host.snapshot(entry.record.projectId)
    entry.flushTimer ??= setTimeout(() => this.flush(entry), FLUSH_MS)
    if (entry.awaitingPrompt) {
      entry.awaitingPrompt = undefined
      this.host.snapshot(entry.record.projectId)
    }
    this.host.stdin.arm(entry.record.projectId, runId, entry)
  }

  private flush(entry: LiveRun): void {
    if (entry.flushTimer) clearTimeout(entry.flushTimer)
    entry.flushTimer = undefined
    if (!entry.buffer) return
    this.host.emit({
      type: 'smartrun.output',
      projectId: entry.record.projectId,
      runId: entry.record.id,
      stepIndex: entry.stepIndex,
      chunk: entry.buffer.replace(ANSI_SEQ, '')
    })
    entry.buffer = ''
  }
}
