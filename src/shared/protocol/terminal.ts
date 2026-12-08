// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export type SmartRunStepStatus = 'await' | 'executing' | 'complete' | 'failed' | 'skipped' | 'stopped'

export interface SmartRunResult {
  ok: boolean
  stepDurations?: number[]
  exitCode: number | null
  at: number
  durationMs: number
  stopped: boolean
  stepStates: SmartRunStepStatus[]
  cwd?: string
}

export interface SmartRunGate {
  step: string
  ask: string
  fact: string
  verb: string
}

export interface SmartRunAsk extends SmartRunGate {
  destroys?: boolean
}

export type SmartRunType = 'task' | 'service'

export type SmartRunService = { state: 'starting' | 'unseen' } | { state: 'ready'; url: string }

export interface SmartRunPatch {
  name?: string
  steps?: string[]
  stop?: string
  allowed?: string[]
}

export interface SmartRunWorktree {
  path: string
  name: string
}

export interface SmartRunView {
  id: string
  projectId: string
  worktree?: SmartRunWorktree
  name: string
  description: string
  type: SmartRunType
  steps: string[]
  stop: string
  consequence: string
  risk: boolean
  asks?: SmartRunAsk[]
  allowed?: string[]
  status: 'analyzing' | 'idle' | 'running' | 'success' | 'failed' | 'stopped'
  stepStates: SmartRunStepStatus[]
  startedAt?: number
  stepDurations?: number[]
  stepStartedAt?: number
  service?: SmartRunService
  cwd?: string
  awaitingInput?: { prompt: string }
  lastResult?: SmartRunResult
  schemaVersion?: number
}

export type SmartRunAgentTool =
  | { kind: 'read'; path: string }
  | { kind: 'search'; pattern: string }
  | { kind: 'output'; step: number | null }
  | { kind: 'message-box'; lines: number }

export interface SmartRunAnswerOption {
  key: string
  label: string
  detail: string
}

export type PtyInput =
  | { terminalId: string; kind: 'data'; data: string }
  | { terminalId: string; kind: 'resize'; cols: number; rows: number }
  | { terminalId: string; kind: 'ack'; chars: number }

export type PtyData =
  | { terminalId: string; kind: 'data'; data: string; seq: number }
  | { terminalId: string; kind: 'exit'; exitCode: number | null }
  | { terminalId: string; kind: 'state'; busy: boolean; tracked?: true }
  | { terminalId: string; kind: 'opened'; info: TerminalInfo }
  | { terminalId: string; kind: 'reveal'; sessionId: string }

export type OpenTerminalResult =
  | { terminalId: string }
  | { unavailable: true; reason: 'no-pty' | 'session-not-found' | 'limit' | 'spawn-failed' }

export interface TerminalInfo {
  terminalId: string
  projectId: string
  sessionId: string
  name: string
  cwd: string
  worktree?: string
  busy: boolean
  exit?: { code: number | null }
  openedByAgent?: true
  tracked?: true
}

export interface TerminalBacklog {
  data: string
  seq: number
}

export interface TerminalExcerpt {
  text: string
  cut: boolean
}

export interface TerminalSnapshot {
  cwd: string
  excerpt: TerminalExcerpt
}

export interface TerminalOutputPart {
  name: string
  cwd?: string | undefined
  excerpt?: TerminalExcerpt | undefined
}

export interface TerminalApi {
  openTerminal(sessionId: string, opts?: { cols: number; rows: number }): Promise<OpenTerminalResult>
  closeTerminal(terminalId: string): Promise<void>
  listTerminals(projectId: string): Promise<TerminalInfo[]>
  renameTerminal(terminalId: string, name: string): Promise<void>
  attachTerminal(terminalId: string): Promise<TerminalBacklog | null>
  terminalSnapshot(terminalId: string): Promise<TerminalSnapshot | null>
  terminalCommand(terminalId: string): Promise<string | null>
  onPtyData(handler: (msg: PtyData) => void): () => void
  sendPtyInput(msg: PtyInput): void
}

export interface SmartRunApi {
  listSmartRuns(projectId: string): Promise<SmartRunView[]>
  createSmartRun(projectId: string, name: string, description: string, worktree?: SmartRunWorktree): Promise<{ runId: string }>
  updateSmartRun(runId: string, patch: SmartRunPatch): Promise<void>
  deleteSmartRun(runId: string): Promise<void>
  reanalyzeSmartRun(runId: string): Promise<void>
  runSmartRun(runId: string): Promise<void>
  stopSmartRun(runId: string): Promise<void>
  restartSmartRun(runId: string): Promise<void>
  steerSmartRun(runId: string, text: string): Promise<void>
  answerSmartRun(runId: string, text: string): Promise<void>
}

export type SmartRunEvent =
  | { type: 'smartrun.list'; projectId: string; runs: SmartRunView[] }
  | {
      type: 'smartrun.analysis'
      projectId: string
      runId: string
      stream?: string
      delta?: string
      tool?: SmartRunAgentTool
      candidates?: string[]
      options?: SmartRunAnswerOption[]
      done?: boolean
      error?: string
    }
  | { type: 'smartrun.output'; projectId: string; runId: string; stepIndex: number | 'stop'; chunk: string }
  | { type: 'smartrun.compose'; projectId: string; runId: string; text: string }
