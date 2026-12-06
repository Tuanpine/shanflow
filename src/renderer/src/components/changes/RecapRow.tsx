// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useRef, useState } from 'react'
import type { RecapMode } from '@shared/protocol'
import { trace } from '../lib/trace'

const log = trace('review')

const MODES: RecapMode[] = ['brief', 'files', 'technical']

const RecapMark = ({ className }: { className?: string }): React.JSX.Element => (
  <svg className={className} viewBox="0 0 16 16" fill="none" strokeWidth={1.5} stroke="currentColor">
    <path d="M8 1.5l1.7 4.3 4.3 1.7-4.3 1.7L8 13.5 6.3 9.2 2 7.5l4.3-1.7L8 1.5z" />
  </svg>
)

type Phase =
  | { kind: 'idle' }
  | { kind: 'busy' }
  | { kind: 'ready'; text: string }
  | { kind: 'failed' }

const persistMode = (m: RecapMode): void => void window.api.saveReviewViewPrefs({ recapMode: m })
export function RecapRow({
  sessionId,
  onModeChange = persistMode,
  door
}: {
  sessionId: string
  onModeChange?: (mode: RecapMode) => void
  door?: React.ReactNode
}): React.JSX.Element {
  const [mode, setMode] = useState<RecapMode>('brief')
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' })
  const seq = useRef(0)

  useEffect(() => {
    let cancelled = false
    window.api
      .getSettings()
      .then((s) => {
        if (!cancelled && s.reviewRecapMode) setMode(s.reviewRecapMode)
      })
      .catch(() => {
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    return () => {
      seq.current++
    }
  }, [sessionId])
  useEffect(() => {
    setPhase({ kind: 'idle' })
  }, [sessionId])

  const generate = (m: RecapMode): void => {
    const my = ++seq.current
    log('recap.request', { sid: sessionId, mode: m })
    setPhase({ kind: 'busy' })
    window.api
      .recapChanges(sessionId, m)
      .then((res) => {
        if (seq.current !== my) return
        setPhase(res ? { kind: 'ready', text: res.text } : { kind: 'failed' })
      })
      .catch(() => {
        if (seq.current === my) setPhase({ kind: 'failed' })
      })
  }

  const pickMode = (m: RecapMode): void => {
    if (m === mode) return
    log('recap.mode', { mode: m })
    setMode(m)
    onModeChange(m)
    if (phase.kind === 'ready' || phase.kind === 'busy') generate(m)
  }

  if (phase.kind === 'ready') {
    return (
      <div className="panel-recap">
        <p className="what">
          <RecapMark className="recap-mark" />
          <span className="recap-text">{phase.text}</span>
        </p>
        <div className="recap-tools">
          <span className="lbl">View</span>
          <select
            className="recap-mode"
            value={mode}
            onChange={(e) => pickMode(e.target.value as RecapMode)}
            aria-label="Recap view"
          >
            {MODES.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
          <button
            className="recap-regen"
            onClick={() => generate(mode)}
            data-tip="Regenerate"
            aria-label="Regenerate recap"
          >
            ↻
          </button>
        </div>
        {door && <div className="crc-row">{door}</div>}
      </div>
    )
  }

  return (
    <div className="panel-recap">
      {phase.kind === 'failed' && (
        <p className="recap-miss">Recap unavailable — try again.</p>
      )}
      <div className="crc-row">
        <button
          className="recap-btn"
          disabled={phase.kind === 'busy'}
          aria-disabled={phase.kind === 'busy'}
          onClick={() => generate(mode)}
        >
          <RecapMark />
          <span>{phase.kind === 'busy' ? 'recapping…' : 'Recap'}</span>
        </button>
        {door}
      </div>
    </div>
  )
}
