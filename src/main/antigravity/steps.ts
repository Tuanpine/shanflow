// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ActionCard } from '@shared/protocol'
import { isTaskNotification } from '../transcript'
import { isMainStep, isUserStep } from './item-ids'
import type { ToolOutcome } from './step-cards'
import type { AcpStep, AcpStepUpdate } from './acp/acp-step'
import { acpViewOf } from './acp/view'
import type { StepFinal, StepUpdate } from './step-types'

export type StepView =
  | { kind: 'user'; text: string }
  | { kind: 'wake'; text: string }
  | { kind: 'answer' }
  | { kind: 'tool'; card: ActionCard; outcome: ToolOutcome | undefined }
  | { kind: 'plan'; args: Record<string, unknown>; ok: boolean }
  | { kind: 'compactTrigger' }
  | { kind: 'compaction' }
  | { kind: 'hidden' }

export type AnyStep = StepFinal | StepUpdate | AcpStep | AcpStepUpdate

export interface ViewCtx {
  cwd: string
}

export const COMPACT_MARK = 'ShanFlow-compact'

const textOf = (s: AnyStep): string => s.text ?? ''

export function viewOf(step: AnyStep, id: string, ctx: ViewCtx): StepView {
  switch (step.type) {
    case 'TEXT_RESPONSE':
    case 'THINKING':
      return textView(step)
    case 'TOOL_CALL':
      return acpViewOf(step, id, ctx)
    case 'COMPACTION':
      return isMainStep(step) ? { kind: 'compaction' } : { kind: 'hidden' }
    default:
      return { kind: 'hidden' }
  }
}

function textView(step: AnyStep): StepView {
  if (isUserStep(step)) return isTaskNotification(textOf(step)) ? { kind: 'wake', text: textOf(step) } : { kind: 'user', text: textOf(step) }
  if (step.source === 'SYSTEM') return isCompactTrigger(step) ? { kind: 'compactTrigger' } : { kind: 'hidden' }
  if (step.source !== 'MODEL' || step.status === 'ERROR') return { kind: 'hidden' }
  return step.target === 'TARGET_USER' ? { kind: 'answer' } : { kind: 'hidden' }
}

function isCompactTrigger(step: AnyStep): boolean {
  const text = textOf(step)
  return isMainStep(step) && text.includes('sender=automated_trigger') && text.includes(COMPACT_MARK)
}

export class CompactRunGate {
  private inRun = false

  public get active(): boolean {
    return this.inRun
  }

  public pass(step: AnyStep, view: StepView): StepView {
    if (!isMainStep(step)) return view
    if (view.kind === 'compactTrigger') this.inRun = true
    else if (view.kind === 'user' || view.kind === 'wake') this.inRun = false
    if (!this.inRun || view.kind === 'compaction') return view
    return { kind: 'hidden' }
  }
}
