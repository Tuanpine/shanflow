// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentEvent, ModelId } from '@shared/protocol'
import type { SmartRunAdvisor, SmartRunAgentHooks, SmartRunAnalysis, SmartRunContract } from './advisor'
import type { LiveRun } from './smart-run-types'
import type { SmartRunStore, SmartRunRecord } from './smart-run-store'
import { openReply } from './smart-run-reply'
import { stepsLookRisky } from './risk'

const DIAG_SIG_CHARS = 600

export interface SmartRunNarrativeHost {
  emit: (e: AgentEvent) => void
  snapshot: (projectId: string) => void
  isLive: (runId: string) => boolean
  getRun: (runId: string) => SmartRunRecord | undefined
  updateRun: (runId: string, patch: Parameters<SmartRunStore['update']>[1]) => void
  getProjectPath: (projectId: string) => string | undefined
  helperModel: () => ModelId
  hooks: (run: SmartRunRecord) => SmartRunAgentHooks
  steer: SmartRunAdvisor['steer']
  diagnose: SmartRunAdvisor['diagnose']
}

export class SmartRunNarrative {
  private diagMemo = new Map<string, { sig: string; text: string }>()

  public constructor(private host: SmartRunNarrativeHost) {}

  public async steer(runId: string, text: string): Promise<void> {
    const run = this.host.getRun(runId)
    const path = run && (run.worktree?.path ?? this.host.getProjectPath(run.projectId))
    if (!run || !path) return
    const say = openReply(this.host.emit, { projectId: run.projectId, runId }, 'steer')
    const result = await this.host.steer(
      path,
      this.host.helperModel(),
      contractOf(run),
      text,
      { live: this.host.isLive(runId), hooks: this.host.hooks(run) },
      say
    )
    if (!this.host.getRun(runId)) return
    if (result) this.record(run, result, this.host.isLive(runId))
    say({ done: true, ...(result ? {} : { error: 'The agent could not answer — try again.' }) })
  }

  public async diagnose(
    projectId: string,
    runId: string,
    entry: LiveRun,
    exitCode: number | null
  ): Promise<void> {
    if (!entry.tail.trim()) return
    const say = openReply(this.host.emit, { projectId, runId }, 'diagnose')
    const sig = `${exitCode}\n${entry.tail.slice(-DIAG_SIG_CHARS)}`
    const memo = this.diagMemo.get(runId)
    if (memo && memo.sig === sig) {
      say({ delta: `(same failure as the last run) ${memo.text}`, done: true })
      return
    }
    let streamed = false
    const read = await this.host
      .diagnose(this.host.helperModel(), contractOf(entry.record), exitCode, entry.tail, (delta) => {
        streamed = true
        say({ delta })
      })
      .catch(() => null)
    if (read !== null && this.host.getRun(runId)) this.diagMemo.set(runId, { sig, text: read })
    say({ done: true, ...(read === null && streamed ? { error: 'The read was cut off — try again.' } : {}) })
  }

  public forget(runId: string): void {
    this.diagMemo.delete(runId)
  }

  private record(run: SmartRunRecord, result: SmartRunAnalysis, live: boolean): void {
    const patch = steeredPatch(run, result, live)
    if (!Object.keys(patch).length) return
    this.host.updateRun(run.id, patch)
    this.host.snapshot(run.projectId)
  }
}

function steeredPatch(
  run: SmartRunRecord,
  result: SmartRunAnalysis,
  live: boolean
): Parameters<SmartRunStore['update']>[1] {
  const steps = result.steps?.length ? result.steps : undefined
  return {
    ...(steps ? { steps } : {}),
    ...(result.type && result.type !== run.type && !live ? { type: result.type } : {}),
    ...(result.stop != null ? { stop: result.stop } : {}),
    ...(result.consequence != null ? { consequence: result.consequence } : {}),
    ...(steps || result.risk != null ? { risk: result.risk === true || stepsLookRisky(steps ?? run.steps) } : {}),
    ...(result.gates ? { gates: [...result.gates, ...run.gates.filter((g) => !result.gates!.some((n) => n.step === g.step))] } : {})
  }
}

function contractOf(r: SmartRunRecord): SmartRunContract {
  return {
    name: r.name,
    description: r.description,
    type: r.type,
    steps: r.steps,
    stop: r.stop,
    consequence: r.consequence
  }
}
