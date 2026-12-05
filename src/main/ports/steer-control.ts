// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ModelId, PermissionMode, PromptImage, SteerRetractOutcome, SteerTraits, ThinkingMode, WakeTask } from '@shared/protocol'

export interface SteerControl {
  readonly lands: SteerTraits['lands']
  push(p: PushPromptParams): Promise<void>
  recoverOnStop(): Promise<SteerStopVerdict[]>
  readonly withdraw?: SteerWithdraw | undefined
}

export interface SteerWithdraw {
  retract(clientMsgId: string): Promise<SteerRetractOutcome>
  sendNow(): Promise<void>
}

export interface PushPromptParams {
  prompt: string
  images?: PromptImage[] | undefined
  model?: ModelId | undefined
  permissionMode?: PermissionMode | undefined
  thinking?: ThinkingMode | undefined
  clientMsgId?: string | undefined
  autoCompactWindow?: number | undefined
  outputStyle?: string | null | undefined
  fastMode?: boolean | undefined
  extraDirs?: string[] | undefined
  wake?: WakeTask[] | undefined
}

export interface SteerStopVerdict {
  clientMsgId: string
  text: string
  recovered: boolean
  images?: PromptImage[] | undefined
}
