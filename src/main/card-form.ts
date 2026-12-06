// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { CodeReviewCall, NextStep } from '@shared/protocol'
import { parseCodeReview } from '@shared/code-review'
import { parseNextStep } from '@shared/next-step'
import { isCodeReview, isWrapUp } from '@shared/tool-kind'

export function cardForm(
  toolName: string,
  input: Record<string, unknown> | undefined
): { nextStep?: NextStep; codeReview?: CodeReviewCall } {
  if (isWrapUp(toolName)) {
    const nextStep = parseNextStep(input)
    return nextStep ? { nextStep } : {}
  }
  const codeReview = isCodeReview(toolName) ? parseCodeReview(input) : undefined
  return codeReview ? { codeReview } : {}
}
