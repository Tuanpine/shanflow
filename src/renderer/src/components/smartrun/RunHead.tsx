// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { SmartRunView } from '@shared/protocol'
import { Facts } from '../lib/FactDot'
import { stateWord } from './meta'
import { runDisabledReason, runVerb } from './runMeta'
import { OpenMark, PENDING_WORD, type RunPending } from './SmartRunRowView'

export function RunHeadState({
  run,
  pending,
  className,
  onOpenAddress
}: {
  run: SmartRunView
  pending: RunPending | undefined
  className: string
  onOpenAddress: (url: string) => void
}): React.JSX.Element | null {
  if (pending) return <span className={className}>{PENDING_WORD[pending]}</span>
  const word = stateWord(run)
  if (!word) return null
  const tone = `${className} ${word.tone}`
  if (word.address)
    return (
      <button className={`${tone} addr`} data-tip={`Open ${word.address.host}`} onClick={() => onOpenAddress(word.address!.url)}>
        {word.address.host}
      </button>
    )
  return (
    <span className={tone}>
      <Facts text={word.text} />
    </span>
  )
}

export interface RunHeadHandlers {
  onRun: () => void
  onStop: () => void
  onRestart: () => void
  onOpenAddress: (url: string) => void
}

export function RunHeadButtons({
  run,
  pending,
  runWaiting,
  handlers
}: {
  run: SmartRunView
  pending: RunPending | undefined
  runWaiting?: string | undefined
  handlers: RunHeadHandlers
}): React.JSX.Element {
  const busy = pending != null
  if (run.status !== 'running') {
    const reason = runDisabledReason(run) ?? runWaiting ?? null
    return (
      <button className="ladder-btn" disabled={busy || reason != null} data-tip={reason ?? undefined} onClick={handlers.onRun}>
        {runVerb(run)}
      </button>
    )
  }
  const service = run.service
  return (
    <>
      {service?.state === 'ready' && (
        <button className="ladder-btn" disabled={busy} onClick={() => handlers.onOpenAddress(service.url)}>
          <OpenMark />
          Open
        </button>
      )}
      {service && service.state !== 'starting' && (
        <button className="ladder-btn" disabled={busy} data-tip="Stop, then start again" onClick={handlers.onRestart}>
          Restart
        </button>
      )}
      <button className="ladder-btn" disabled={busy} data-tip="Stop run" onClick={handlers.onStop}>
        Stop
      </button>
    </>
  )
}
