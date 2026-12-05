// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useState } from 'react'
import type { BrowserPage } from '@shared/protocol'
import { useStore } from './state/bound'
import { prefersReducedMotion } from '../lib/reducedMotion'
import { HAND_AT_REST, HandPilot, type HandView } from './handPilot'
import { slotPoint, type Size } from './hostLayout'

const FADE_MS = 160
const DART = 'M3.8 3.8 16.6 8.3 10.6 10.6 8.3 16.6z'

function arrived(seq: number): void {
  window.api.browserCursorArrived(seq).catch(() => {})
}

export function AgentCursorOverlay({ page, slot }: { page: BrowserPage; slot: Size | null }): React.JSX.Element {
  const cursor = useStore((s) => s.browserCursor[page.id])
  const held = page.control === 'agent'
  const [view, setView] = useState<HandView>(HAND_AT_REST)
  const [pilot] = useState(() => new HandPilot((patch) => setView((v) => ({ ...v, ...patch })), arrived))
  useEffect(() => () => pilot.dispose(), [pilot])
  useEffect(() => {
    if (!held) pilot.release()
  }, [held, pilot])
  const seq = cursor?.seq
  useEffect(() => {
    if (cursor) pilot.point(cursor, held, prefersReducedMotion())
  }, [seq, pilot])
  const at = view.at && slotPoint(view.at, slot, page)
  const ring = view.ring && { key: view.ring.key, ...slotPoint(view.ring, slot, page) }
  const place = at ? { transform: `translate(${at.x}px, ${at.y}px)`, transitionDuration: `${view.ms}ms, ${FADE_MS}ms` } : undefined
  return (
    <>
      {ring && (
        <span
          key={ring.key}
          className="bw-ripple"
          style={{ left: ring.x, top: ring.y }}
          onAnimationEnd={() => setView((v) => ({ ...v, ring: null }))}
        />
      )}
      <div className={`bw-hand${view.shown ? ' shown' : ''}${view.down ? ' down' : ''}`} style={place} aria-hidden="true">
        <svg viewBox="0 0 20 20">
          <path className="key" d={DART} />
          <path className="ink" d={DART} />
        </svg>
      </div>
    </>
  )
}
