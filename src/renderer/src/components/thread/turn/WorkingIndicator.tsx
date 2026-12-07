// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useRef } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { ENGINE_NAME } from '@shared/engines'
import { useStore } from '../../../store'
import { Band, LineDot } from './Band'
import { BgTasksFact } from './BgTasksFact'
import { useNow } from '../../lib/useNow'
import { keyText } from '../../lib/chords'
import { bandTicks, deriveBand, selectBandInputs, type BandView } from './band-derive'

export function WorkingIndicator({ sessionId, draining }: { sessionId: string; draining?: boolean | undefined }) {
  const inputs = useStore(useShallow((s) => selectBandInputs(s, sessionId)))
  const now = useNow(bandTicks(inputs))
  const held = useRef<BandView | null>(null)
  const band = deriveBand(inputs, now, draining ? held.current : null)

  useEffect(() => {
    if (band?.live) held.current = band
    else if (!draining) held.current = null
  })

  if (!band) return null
  const extras = (
    <>
      {band.bg && <BgTasksFact count={band.bg.count} withDot={band.bg.dot} inWindow={inputs.tasksHeld} />}
      <ComputerUseNote sessionId={sessionId} />
      {band.live && <EscStopNote sessionId={sessionId} />}
    </>
  )
  return (
    <Band state={band.state} word={band.word} held={band.held} meta={band.meta} quiet={band.quiet} extras={extras} />
  )
}

function EscStopNote({ sessionId }: { sessionId: string }) {
  const armed = useStore((s) => s.escStopFor === sessionId)
  if (!armed) return null
  return (
    <span className="wb-escstop">
      <LineDot />
      {keyText({ key: 'Escape' })} again to stop
    </span>
  )
}

function ComputerUseNote({ sessionId }: { sessionId: string }) {
  const engine = useStore((s) => (s.computerUser?.sessionId === sessionId ? s.computerUser.engine : null))
  const armed = useStore((s) => s.escStopFor === sessionId)
  if (!engine) return null
  return (
    <>
      <span className="wb-held wb-computer">
        <LineDot />
        <span className="hw">{ENGINE_NAME[engine]} is using your computer</span>
      </span>
      {!armed && (
        <span className="wb-escstop">
          <LineDot />
          {keyText({ key: 'Escape' })} to stop
        </span>
      )}
    </>
  )
}
