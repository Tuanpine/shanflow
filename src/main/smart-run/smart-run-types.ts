// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentEvent, ModelId, SmartRunService, SmartRunStepStatus } from '@shared/protocol'
import type { SmartRunAdvisor } from './advisor'
import type { SmartRunRecord } from './smart-run-store'
import type { SmartRunStdin } from './smart-run-stdin'
import type { SmartRunNarrative } from './smart-run-narrative'
import type { StepProcess, StepSpawner } from './step-process'
import type { UsageCounter } from '../ports/usage-counter'

export interface LiveRun {
  record: SmartRunRecord
  steps: string[]
  cwd: string
  child: StepProcess
  stepIndex: number
  stepStates: SmartRunStepStatus[]
  startedAt: number
  stopping: boolean
  buffer: string
  flushTimer?: NodeJS.Timeout | undefined
  awaitingPrompt?: string | undefined
  tail: string
  promptTimer?: NodeJS.Timeout | undefined
  outputs: string[]
  stepStartedAt: number
  stepDurations: number[]
  service?: SmartRunService | undefined
  readyScan?: string | undefined
  readyTimer?: NodeJS.Timeout | undefined
}

export interface SmartRunDeps extends SmartRunAdvisor {
  emit: (e: AgentEvent) => void
  getProjectPath: (projectId: string) => string | undefined
  helperModel: () => ModelId
  resolveEnv?: () => Promise<NodeJS.ProcessEnv>
  spawner?: StepSpawner
  usage?: UsageCounter
}

export interface SmartRunEngineHost {
  readonly stdin: SmartRunStdin
  readonly narrative: SmartRunNarrative
  readonly spawner: StepSpawner
  readonly resolveEnv?: (() => Promise<NodeJS.ProcessEnv>) | undefined
  readonly usage?: UsageCounter | undefined
  emit(e: AgentEvent): void
  snapshot(projectId: string): void
}
