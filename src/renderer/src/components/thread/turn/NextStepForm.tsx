// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useState } from 'react'
import type { NextStep, NextStepButton } from '@shared/protocol'
import { nextStepReplyText } from '@shared/next-step'
import { useStore } from '../../../store'
import { useThreadSession } from '../thread-engine'
import { trace } from '../../lib/trace'
import { FactDot } from '../../lib/FactDot'

const log = trace('thread')

const CLICKED_KEY = 'nextStep.clicked'
const CLOSED_KEY = 'nextStep.closed'

function stored(key: string): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(key) ?? '[]')
    return Array.isArray(raw) ? (raw as string[]) : []
  } catch {
    return []
  }
}

const remember = (key: string, id: string): void =>
  localStorage.setItem(key, JSON.stringify([...stored(key), id].slice(-200)))

function EyeOff() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <path d="M2 8s2.2-4 6-4 6 4 6 4-2.2 4-6 4-6-4-6-4z" />
      <circle cx="8" cy="8" r="1.8" />
      <path d="M3 13 13 3" />
    </svg>
  )
}

function Cross() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <path d="M4.5 4.5l7 7M11.5 4.5l-7 7" />
    </svg>
  )
}

function PullRequest() {
  return (
    <svg className="ic" viewBox="0 0 16 16" aria-hidden="true">
      <circle cx="4.5" cy="3.5" r="1.5" />
      <circle cx="4.5" cy="12.5" r="1.5" />
      <circle cx="11.5" cy="12.5" r="1.5" />
      <path d="M4.5 5v6" />
      <path d="M11.5 11V6.5a2 2 0 0 0-2-2H7" />
      <path d="M8.5 3 7 4.5 8.5 6" />
    </svg>
  )
}

export function NextStepForm({
  id,
  step,
  settled,
  hold
}: {
  id: string
  step: NextStep
  settled: boolean
  hold: boolean
}) {
  const sessionId = useThreadSession()
  const canPr = useStore((s) => s.sessions.find((x) => x.id === sessionId)?.worktree != null)
  const [done, setDone] = useState(() => stored(CLICKED_KEY).includes(id))
  const [closed, setClosed] = useState(() => stored(CLOSED_KEY).includes(id))
  const [replied, setReplied] = useState(false)
  const suggest = useStore((s) => s.suggestNextSteps)
  const setSuggest = useStore((s) => s.setSuggestNextSteps)
  const buttons = done ? [] : step.buttons.filter((b) => 'label' in b || canPr)

  const press = (b: NextStepButton): void => {
    log('next-step', { sessionId, id, button: 'label' in b ? 'reply' : b.action })
    if ('label' in b) {
      setReplied(true)
      void useStore.getState().sendComposed({ sessionId, text: nextStepReplyText(step, b.label) })
      return
    }
    remember(CLICKED_KEY, id)
    setDone(true)
    void useStore.getState().openReview('commit')
  }

  const close = (): void => {
    log('next-step', { sessionId, id, button: 'close' })
    remember(CLOSED_KEY, id)
    setClosed(true)
  }

  if (replied || closed || (settled && !done)) return null
  if (!suggest && !done)
    return (
      <div className={`nx-gone${hold ? ' drain-hold' : ''}`}>
        Next steps hidden
        <FactDot />
        <button className="nx-link" onClick={() => setSuggest(true)}>
          Show again
        </button>
      </div>
    )

  return (
    <div
      className={`dc next${settled ? ' settled' : ''}${hold ? ' drain-hold' : ''}`}
      role="group"
      aria-label="Next step"
    >
      <div className="dc-head">
        {step.ask}
        <span className="nx-ctl">
          {!done && (
            <button
              className="nx-hide"
              aria-label="Hide next steps from now on"
              data-tip="Hide next steps"
              onClick={() => setSuggest(false)}
            >
              <EyeOff />
            </button>
          )}
          <button className="nx-close" aria-label="Close" data-tip="Close" onClick={close}>
            <Cross />
          </button>
        </span>
      </div>
      <div className="nx-body">{step.recap}</div>
      {buttons.length > 0 && (
        <div className="dc-acts">
          {buttons.map((b, i) => (
            <button
              key={i}
              className={`dc-btn${i === 0 ? ' default' : ''}`}
              onClick={() => press(b)}
            >
              {'label' in b ? (
                b.label
              ) : (
                <>
                  <PullRequest />
                  Open a PR
                </>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
