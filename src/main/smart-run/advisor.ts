// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ModelId, SmartRunAgentTool, SmartRunAnswerOption, SmartRunGate, SmartRunType } from '@shared/protocol'

export interface SmartRunAnalysis {
  name?: string
  type?: SmartRunType
  steps?: string[]
  stop?: string
  consequence?: string
  risk?: boolean
  gates?: SmartRunGate[]
  candidates?: string[]
}

export interface SmartRunContract {
  name: string
  description: string
  type: SmartRunType
  steps: string[]
  stop: string
  consequence: string
}

export type AgentFrame = { delta: string } | { tool: SmartRunAgentTool }

export interface SmartRunAgentHooks {
  readOutput(step: number | null): string
  putInMessageBox(text: string, output: boolean): number
}

export interface SmartRunAssist {
  intro?: string
  options: SmartRunAnswerOption[]
}

export interface SmartRunAdvisor {
  analyze: (
    projectPath: string,
    model: ModelId,
    brief: { name: string; description: string },
    onFrame: (frame: AgentFrame) => void,
    signal: AbortSignal
  ) => Promise<SmartRunAnalysis | null>
  steer: (
    projectPath: string,
    model: ModelId,
    contract: SmartRunContract,
    text: string,
    at: { live: boolean; hooks: SmartRunAgentHooks },
    onFrame: (frame: AgentFrame) => void
  ) => Promise<SmartRunAnalysis | null>
  proposeAnswers: (model: ModelId, prompt: string, outputTail: string) => Promise<SmartRunAssist | null>
  diagnose: (
    model: ModelId,
    contract: SmartRunContract,
    exitCode: number | null,
    outputTail: string,
    onDelta: (text: string) => void
  ) => Promise<string | null>
}
