// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useId, useRef, useState } from 'react'
import type { StartChoice, StartProposal } from '@shared/protocol'
import { useStore } from '../../../store'
import { useClampOverflow } from '../../lib/useClampOverflow'
import { DcHead, DecisionCard, withInlineCode } from './DecisionCard'
import { StartFacts, UnavailableLine } from './StartFacts'
import { StartOptions } from './StartOptions'
import { StartDeck } from './StartDeck'
import { StartRecordLine } from './StartRecords'
import { reviewTitle, useStartAnswers, type StartGateItem } from './StartShared'
import { keyTip } from './approval-copy'
import { cardChoice, cardKeys } from './card-keys'
import { initialSetup } from './start-setup'
import { UnattendedLine } from './UnattendedLine'

export function StartCard({ item }: { item: StartGateItem }) {
  if (item.status === 'done') return null
  return item.tasks.length > 1 ? <StartDeck item={item} /> : <SingleStart item={item} proposal={item.tasks[0]!} />
}

function SingleStart({ item, proposal }: { item: StartGateItem; proposal: StartProposal }) {
  const models = useStore((s) => s.supportedModels)
  const [setup, setSetup] = useState(() => initialSetup(proposal, models))
  const [opts, setOpts] = useState(false)
  const optsId = useId()
  const { busy, send } = useStartAnswers(item)
  if (item.status !== 'pending') return <ClosedRecord item={item} proposal={proposal} />
  const answer = (choice: StartChoice): void =>
    send([choice === 'start' ? { index: proposal.index, choice, setup } : { index: proposal.index, choice }])
  return (
    <DecisionCard className="start" aria-label="Start a session" {...cardKeys()}>
      <DcHead
        kind="nest"
        after={
          <span className="aside" data-tip={reviewTitle(proposal)}>
            {proposal.kind}
          </span>
        }
      >
        {`Start “${proposal.title}”?`}
      </DcHead>
      <BriefQuote brief={proposal.brief} />
      <StartFacts proposal={proposal} setup={setup} />
      <UnavailableLine proposal={proposal} />
      {opts && <StartOptions id={optsId} proposal={proposal} setup={setup} onChange={setSetup} />}
      <UnattendedLine requestId={item.requestId} safe="Not started" />
      <div className="dc-acts">
        <button
          type="button"
          className="dc-btn primary"
          disabled={busy}
          {...keyTip(1, 'Runs as its own session')}
          {...cardChoice(1)}
          onClick={() => answer('start')}
        >
          Start
        </button>
        <button
          type="button"
          className="dc-btn"
          disabled={busy}
          {...keyTip(2, 'The agent does it here')}
          {...cardChoice(2)}
          onClick={() => answer('here')}
        >
          Do it here
        </button>
        <button
          type="button"
          className="dc-btn"
          aria-expanded={opts}
          aria-controls={optsId}
          onClick={() => setOpts(!opts)}
        >
          Options
        </button>
        <button
          type="button"
          className="dc-btn"
          disabled={busy}
          {...keyTip(3, 'Cancel')}
          {...cardChoice(3, 'safe')}
          onClick={() => answer('decline')}
        >
          Cancel
        </button>
      </div>
    </DecisionCard>
  )
}

function ClosedRecord({ item, proposal }: { item: StartGateItem; proposal: StartProposal }) {
  const record = item.decided[proposal.index] ?? {
    index: proposal.index,
    title: proposal.title,
    verb: 'not-started' as const
  }
  return <StartRecordLine record={record} at={item.decidedAt[proposal.index]} />
}

function BriefQuote({ brief }: { brief: string }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const overflows = useClampOverflow(ref, brief)
  return (
    <>
      <div ref={ref} className={open ? 'dc-quote' : 'dc-quote clamped'}>
        {withInlineCode(brief)}
      </div>
      {overflows && (
        <button type="button" className="dc-more" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? 'Show less' : 'Show more'}
        </button>
      )}
    </>
  )
}
