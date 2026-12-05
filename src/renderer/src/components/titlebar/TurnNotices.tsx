// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useRef, useState } from 'react'
import { useStore } from '../../store'
import type { TurnNotice } from '../../store/slices/turn-notices'
import { StatusGlyph } from '../lib/StatusGlyph'
import { FactDot } from '../lib/FactDot'
import { Close } from '../icons'
import { trace } from '../lib/trace'

const log = trace('attention')

const STAY_MS = 6000
const AGAIN_MS = 4000
const OUT_MS = 160

export function TurnNotices() {
  const notices = useStore((s) => s.turnNotices)
  const activeId = useStore((s) => s.activeId)
  const inSession = useStore((s) => s.view === 'session')
  const dropTurnNotice = useStore((s) => s.dropTurnNotice)
  const [held, setHeld] = useState(false)

  useEffect(() => {
    if (inSession && activeId) dropTurnNotice(activeId)
  }, [inSession, activeId, dropTurnNotice])

  return (
    <div
      className="turn-notices"
      role="status"
      aria-live="polite"
      onMouseEnter={() => setHeld(true)}
      onMouseLeave={() => setHeld(false)}
    >
      {notices.map((n) => (
        <NoticeCard key={`${n.sessionId}:${n.at}`} notice={n} held={held} />
      ))}
    </div>
  )
}

function NoticeCard({ notice, held }: { notice: TurnNotice; held: boolean }) {
  const title = useStore((s) => s.sessions.find((x) => x.id === notice.sessionId)?.title) ?? 'A session'
  const openSession = useStore((s) => s.openSession)
  const dropTurnNotice = useStore((s) => s.dropTurnNotice)
  const [out, setOut] = useState(false)
  const waited = useRef(false)

  useEffect(() => {
    if (held || out) return
    const t = setTimeout(() => setOut(true), waited.current ? AGAIN_MS : STAY_MS)
    return () => {
      clearTimeout(t)
      waited.current = true
    }
  }, [held, out])

  useEffect(() => {
    if (!out) return
    const t = setTimeout(() => dropTurnNotice(notice.sessionId), OUT_MS)
    return () => clearTimeout(t)
  }, [out, notice.sessionId, dropTurnNotice])

  const word = notice.failed ? 'failed' : 'finished'
  return (
    <div className={`tf-note${out ? ' out' : ''}`}>
      <button
        type="button"
        className="tf-note-open"
        aria-label={`${title}, ${word}. Open`}
        onClick={() => {
          log('turn-notice-open', { sid: notice.sessionId })
          void openSession(notice.sessionId)
        }}
      >
        <StatusGlyph glyph={notice.failed ? 'error' : 'done'} />
        <span className="tf-note-body">
          <b>{title}</b>
          <span className="tf-note-text">
            {notice.failed ? (
              <>
                <em>Failed</em>
                {notice.text && (
                  <>
                    <FactDot />
                    {notice.text}
                  </>
                )}
              </>
            ) : (
              notice.text || 'Finished'
            )}
          </span>
        </span>
      </button>
      <button type="button" className="tf-note-x" aria-label="Dismiss" data-tip="Dismiss" onClick={() => setOut(true)}>
        <Close />
      </button>
    </div>
  )
}
