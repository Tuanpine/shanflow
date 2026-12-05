// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useState } from 'react'
import type { PermissionMode, ScheduleAction, ScheduleAnswer, ScheduleProposal } from '@shared/protocol'
import { useStore, type ThreadItem } from '../../../store'
import { trace } from '../../lib/trace'
import { keyTip } from './approval-copy'
import { cardChoice, cardKeys } from './card-keys'
import { DcHead, DecisionCard } from './DecisionCard'
import { NextTimes, ScheduleCardFacts, modePicked } from './ScheduleCardFacts'
import { UnattendedLine } from './UnattendedLine'
import { useThreadSession } from '../thread-engine'

const log = trace('thread')

type ScheduleGateItem = Extract<ThreadItem, { role: 'scheduleGate' }>

interface CardCopy {
  label: string
  title: (p: ScheduleProposal) => string
  go: string
  safe: string
}

const COPY: Record<ScheduleAction, CardCopy> = {
  create: {
    label: 'Schedule a task',
    title: (p) => `Schedule “${p.after.name}”?`,
    go: 'Schedule',
    safe: 'Not scheduled'
  },
  update: {
    label: 'Change a scheduled task',
    title: (p) => `Change “${(p.before ?? p.after).name}”?`,
    go: 'Save the change',
    safe: 'Not changed'
  },
  delete: { label: 'Delete a scheduled task', title: (p) => `Delete “${p.after.name}”?`, go: 'Delete', safe: 'Kept' },
  repeat: { label: 'Repeat a prompt', title: () => 'Repeat this here?', go: 'Repeat', safe: 'Not repeated' }
}

export function ScheduleGateCard({ item }: { item: ScheduleGateItem }) {
  const { proposal, requestId } = item
  const { action } = proposal
  const sessionId = useThreadSession()
  const answerStore = useStore((s) => s.answerScheduleProposal)
  const [mode, setMode] = useState<PermissionMode>(proposal.after.permissionMode)
  const pending = item.status === 'pending'
  const copy = COPY[action]
  const answer = (a: ScheduleAnswer): void => {
    if (!pending) return
    log('schedule-answer', { requestId, action, answer: a.answer })
    void answerStore(sessionId, requestId, a)
  }
  const approve = (): void =>
    answer(modePicked(proposal) ? { answer: 'approve', permissionMode: mode } : { answer: 'approve' })
  const reject = (): void => answer({ answer: 'reject' })
  const edit = (): void => answer({ answer: 'edit' })
  return (
    <DecisionCard className="sched-card" aria-label={copy.label} {...(pending ? cardKeys() : {})}>
      <PromptHead proposal={proposal} title={copy.title(proposal)} />
      <ScheduleCardFacts proposal={proposal} mode={mode} onMode={setMode} />
      <NextTimes proposal={proposal} />
      <UnattendedLine requestId={requestId} safe={copy.safe} />
      {action === 'delete' ? (
        <div className="dc-acts">
          <button
            type="button"
            className="dc-btn default"
            disabled={!pending}
            {...keyTip(1, 'Keep it')}
            {...cardChoice(1, 'safe')}
            onClick={reject}
          >
            Keep it
          </button>
          <button
            type="button"
            className="dc-btn danger"
            disabled={!pending}
            {...keyTip(2, 'Its runs are kept')}
            {...cardChoice(2, 'lasting')}
            onClick={approve}
          >
            Delete
          </button>
        </div>
      ) : (
        <div className="dc-acts">
          <button
            type="button"
            className="dc-btn primary"
            disabled={!pending}
            {...keyTip(1, copy.go)}
            {...cardChoice(1)}
            onClick={approve}
          >
            {copy.go}
          </button>
          <button
            type="button"
            className="dc-btn"
            disabled={!pending}
            {...keyTip(2, 'Edit first')}
            {...cardChoice(2)}
            onClick={edit}
          >
            Edit first…
          </button>
          <button
            type="button"
            className="dc-btn"
            disabled={!pending}
            {...keyTip(3, 'Cancel')}
            {...cardChoice(3, 'safe')}
            onClick={reject}
          >
            Cancel
          </button>
        </div>
      )}
    </DecisionCard>
  )
}

function PromptHead({ proposal, title }: { proposal: ScheduleProposal; title: string }) {
  const [showOld, setShowOld] = useState(false)
  const old = proposal.action === 'update' ? proposal.before?.prompt : undefined
  const changed = old !== undefined && old !== proposal.after.prompt
  const toggle = changed && (
    <button
      type="button"
      className="sc-chg"
      aria-pressed={showOld}
      data-tip={showOld ? 'Show new prompt' : 'Show old prompt'}
      onClick={() => setShowOld(!showOld)}
    >
      {showOld ? 'was' : 'changed'}
    </button>
  )
  return (
    <>
      <DcHead kind="clock" after={toggle}>
        {title}
      </DcHead>
      <div className={changed && showOld ? 'dc-quote whole old' : 'dc-quote whole'}>
        {changed && showOld ? old : proposal.after.prompt}
      </div>
    </>
  )
}
