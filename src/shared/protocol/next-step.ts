// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export type NextStepAction = 'create_pr'

export type NextStepButton = { label: string } | { action: NextStepAction }

export interface NextStep {
  recap: string
  ask?: string | undefined
  buttons: NextStepButton[]
}
