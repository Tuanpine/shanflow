// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useState } from 'react'
import type { StartAnswer, StartChoice, StartProposal, StartRecord, StartSetup } from '@shared/protocol'
import { useStore } from '../../../store'
import { DcHead, DecisionCard, withoutCodeMarks } from './DecisionCard'
import { StartFacts, UnavailableLine } from './StartFacts'
import { StartRecordLine } from './StartRecords'
import { reviewTitle, useStartAnswers, type StartGateItem } from './StartShared'
import { keyTip } from './approval-copy'
import { cardChoice, cardKeys } from './card-keys'
import { initialSetup, worktreeAside } from './start-setup'
import { UnattendedLine } from './UnattendedLine'

const ANSWERED: Record<StartRecord['verb'], string> = {
  started: 'Started',
  here: 'Doing it here',
  'not-started': 'Skipped'
}

export function StartDeck({ item }: { item: StartGateItem }) {
  const models = useStore((s) => s.supportedModels)
  const [setups] = useState<Record<number, StartSetup>>(() =>
    Object.fromEntries(item.tasks.map((t) => [t.index, initialSetup(t, models)]))
  )
  const { busy, send } = useStartAnswers(item)
  if (item.status !== 'pending')
    return item.tasks.map((t) => (
      <StartRecordLine
        key={t.index}
        record={item.decided[t.index] ?? { index: t.index, title: t.title, verb: 'not-started' }}
        at={item.decidedAt[t.index]}
      />
    ))
  const left = item.tasks.filter((t) => !item.decided[t.index])
  const answer = (index: number, choice: StartChoice): StartAnswer =>
    choice === 'start' ? { index, choice, setup: setups[index] } : { index, choice }
  const n = item.tasks.length
  const aside = worktreeAside(item.tasks.filter((t) => setups[t.index]?.folder === 'worktree').length)
  return (
    <DecisionCard className="start" aria-label="Start sessions" {...cardKeys()}>
      <DcHead kind="nest" after={aside && <span className="aside">{aside}</span>}>
        {`Start ${n} sessions?`}
      </DcHead>
      <div className="dc-items">
        {item.tasks.map((t) => (
          <DeckRow
            key={t.index}
            proposal={t}
            setup={setups[t.index] ?? t.plan}
            decided={item.decided[t.index]}
            busy={busy}
            onAnswer={(c) => send([answer(t.index, c)])}
          />
        ))}
      </div>
      <UnattendedLine requestId={item.requestId} safe="Not started" />
      <div className="dc-acts">
        <button
          type="button"
          className="dc-btn primary"
          disabled={busy}
          {...keyTip(1, 'Each in its own session')}
          {...cardChoice(1)}
          onClick={() => send(left.map((t) => answer(t.index, 'start')))}
        >
          {startAllLabel(left.length, n)}
        </button>
        <button
          type="button"
          className="dc-btn"
          disabled={busy}
          {...keyTip(2, left.length === 1 ? 'Cancel' : 'Cancel all')}
          {...cardChoice(2, 'safe')}
          onClick={() => send(left.map((t) => answer(t.index, 'decline')))}
        >
          {left.length === 1 ? 'Cancel' : 'Cancel all'}
        </button>
      </div>
    </DecisionCard>
  )
}

function startAllLabel(left: number, total: number): string {
  if (left === total) return `Start all ${total}`
  return left === 1 ? 'Start the last one' : `Start the other ${left}`
}

interface DeckRowProps {
  proposal: StartProposal
  setup: StartSetup
  decided: StartRecord | undefined
  busy: boolean
  onAnswer: (choice: StartChoice) => void
}

function DeckRow({ proposal, setup, decided, busy, onAnswer }: DeckRowProps) {
  return (
    <div className="dc-it">
      <div className="row1">
        {proposal.title}
        <span className="kind" data-tip={reviewTitle(proposal)}>
          {proposal.kind}
        </span>
        <span className="ia">
          {decided ? (
            <span className="st">{ANSWERED[decided.verb]}</span>
          ) : (
            <>
              <button type="button" disabled={busy} onClick={() => onAnswer('start')}>
                Start
              </button>
              <button type="button" disabled={busy} onClick={() => onAnswer('here')}>
                Do it here
              </button>
              <button type="button" disabled={busy} onClick={() => onAnswer('decline')}>
                Skip
              </button>
            </>
          )}
        </span>
      </div>
      <div className="brief" data-tip={withoutCodeMarks(proposal.brief)}>
        {withoutCodeMarks(proposal.brief)}
      </div>
      <StartFacts proposal={proposal} setup={setup} />
      <UnavailableLine proposal={proposal} />
    </div>
  )
}
