// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ActionKind } from '@shared/protocol'

export type {
  AgentRun,
  AsideAnswer,
  AsideBusy,
  McpAuthCleared,
  McpAuthStart,
  PermissionDecisionClassification,
  PermissionOutcome,
  ReviveRunParams,
  RewindProbe,
  StartTurnParams,
  ToolPermissionRequest,
  TurnChangeFile,
  TurnChangePoint,
  TurnCompleteInfo,
  TurnEnd,
  UnsendCandidate
} from '../ports/agent-run'
export type { PushPromptParams, SteerControl, SteerStopVerdict, SteerWithdraw } from '../ports/steer-control'

export interface ActionMeta {
  kind: ActionKind
  filePath?: string | undefined
  editTool?: { name: string; input: Record<string, unknown> } | undefined
}
