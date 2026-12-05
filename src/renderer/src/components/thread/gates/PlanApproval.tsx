// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useState } from 'react'
import type { PermissionMode, PermissionRequest, PlanRecord } from '@shared/protocol'
import { useStore, type ThreadItem } from '../../../store'
import { MarkdownText } from '../MarkdownText'
import { planCount } from '../../plan/PlanRows'
import { keyTip } from './approval-copy'
import { FactDot } from '../../lib/FactDot'
import { cardChoice, cardKeys } from './card-keys'
import { DcHead, DcIcon, DecisionCard } from './DecisionCard'
import { UnattendedLine } from './UnattendedLine'
import { useThreadSession } from '../thread-engine'

type PlanRecordItem = Extract<ThreadItem, { role: 'planRecord' }>

export function PlanFork({ request }: { request: PermissionRequest }) {
  const sid = useThreadSession()
  const answerPlanDecision = useStore((s) => s.answerPlanDecision)
  return (
    <DecisionCard className="plan-card" aria-label="Approve this plan?" {...cardKeys()}>
      <DcHead kind="plan">Approve this plan?</DcHead>
      <div className="dc-doc plan-doc">
        <MarkdownText text={request.detail} />
      </div>
      <UnattendedLine requestId={request.id} safe="Not approved" />
      <div className="dc-acts">
        <button
          className="dc-btn primary"
          {...keyTip(1, 'Approve, auto-accept edits')}
          {...cardChoice(1, 'lasting')}
          onClick={() => answerPlanDecision(sid, request.id, { kind: 'approve', mode: 'acceptEdits' })}
        >
          Approve, auto-accept edits
        </button>
        <button
          className="dc-btn"
          {...keyTip(2, 'Approve, ask before each edit')}
          {...cardChoice(2)}
          onClick={() => answerPlanDecision(sid, request.id, { kind: 'approve', mode: 'default' })}
        >
          Approve, ask before each edit
        </button>
        <button
          className="dc-btn"
          {...keyTip(3, 'Keep planning')}
          {...cardChoice(3, 'safe')}
          onClick={() => answerPlanDecision(sid, request.id, { kind: 'keep-planning' })}
        >
          Keep planning
        </button>
      </div>
    </DecisionCard>
  )
}

function postureLabel(mode: PermissionMode): string {
  return mode === 'acceptEdits' ? 'auto-accepting edits' : 'asking before each edit'
}

function autoModeLabel(mode: PermissionMode): string {
  if (mode === 'bypass') return 'bypass'
  if (mode === 'auto') return 'Auto'
  if (mode === 'acceptEdits') return 'auto-accept edits'
  return mode
}

function AutoPlanCard({ record }: { record: PlanRecord }) {
  const tip = 'Set by the session mode'
  return (
    <DecisionCard className="plan-card resolved" aria-label="Plan, approved automatically">
      <DcHead
        kind="plan"
        after={
          <span className="aside plan-posture" data-tip={tip}>
            under {autoModeLabel(record.mode)}
          </span>
        }
      >
        Plan approved automatically
      </DcHead>
      <div className="dc-doc plan-doc">
        <MarkdownText text={record.plan} />
      </div>
    </DecisionCard>
  )
}

function ApprovedPlanRecord({ record }: { record: PlanRecord }) {
  const sid = useThreadSession()
  const steps = useStore((s) => s.plans[sid])
  const [open, setOpen] = useState(false)
  const count = steps && steps.length ? planCount(steps) : undefined
  return (
    <div className="records">
      <div className={`plan-reveal${open ? ' open' : ''}`}>
        <button className="perm-note approved pr-summary" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
          <DcIcon kind="plan" />
          <span className="pn-t">
            Plan approved
            <FactDot />
            <b>{postureLabel(record.mode)}</b>
          </span>
          <span className="pr-view">
            View plan
            <svg
              className="pr-caret"
              viewBox="0 0 10 10"
              strokeWidth={1.5}
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M2 4l3 3 3-3" />
            </svg>
          </span>
        </button>
        {open && (
          <div className="dc-doc plan-doc pr-doc">
            <MarkdownText text={record.plan} />
          </div>
        )}
      </div>
      {count && (
        <div className="perm-note handoff">
          <svg
            viewBox="0 0 16 16"
            fill="none"
            strokeWidth={1.5}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M6 3.5h7M6 8h7M6 12.5h7" />
            <path d="M2.6 3.4l.8.8 1.4-1.6M2.6 7.9l.8.8 1.4-1.6" />
          </svg>
          <span className="pn-t">
            Working the plan
            <FactDot />
            <span className="live">
              live task list
              <FactDot />
              {count.done} of {count.total} done
            </span>
          </span>
        </div>
      )}
    </div>
  )
}

export function PlanDecision({ item }: { item: PlanRecordItem }) {
  return item.record.resolution === 'auto' ? (
    <AutoPlanCard record={item.record} />
  ) : (
    <ApprovedPlanRecord record={item.record} />
  )
}
