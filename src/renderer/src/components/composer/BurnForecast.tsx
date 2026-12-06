// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useState } from 'react'
import { useStore } from '../../store'
import { sessionStatus, turnRunning } from '../../store/session-status'
import { sessionEngineOf } from '../../store/context-window'
import { useNow } from '../lib/useNow'
import { isComposing } from '../lib/keyboard'
import {
  atRest,
  coarseIdle,
  deriveForecast,
  forecastFamily,
  forecastVisible,
  fmtBurn,
  type ForecastFamily
} from '../lib/burn'

const api = window.api

const CLOSER: Record<ForecastFamily, string> = {
  away: 'That’s the tradeoff that lets you leave a long session and pick it back up later.',
  switch: 'That’s the tradeoff for switching models mid-session.',
  generic: 'That’s the tradeoff that keeps a long session cheap to work in.'
}

export function BurnForecast() {
  const activeId = useStore((s) => s.activeId)
  const external = useStore((s) => sessionEngineOf(s, s.activeId) !== 'claude')
  const status = useStore((s) => (activeId ? (sessionStatus(s, activeId) ?? 'idle') : 'idle'))
  const running = useStore((s) => turnRunning(s, activeId))
  const contextTokens = useStore((s) =>
    activeId ? (s.usage[activeId]?.contextTokens ?? 0) : 0
  )
  const lastActiveAt = useStore(
    (s) => s.sessions.find((x) => x.id === activeId)?.lastActiveAt
  )
  const model = useStore((s) => (activeId ? s.effectiveOptions(activeId).model : undefined))
  const visible = useStore((s) => (activeId ? forecastVisible(s, activeId) : false))
  const forecast = useStore((s) => (activeId ? s.forecast[activeId] : null))
  const setForecast = useStore((s) => s.setForecast)
  const dismissForecast = useStore((s) => s.dismissForecast)
  const openContextPanel = useStore((s) => s.openContextPanel)
  const openSettings = useStore((s) => s.openSettings)
  const [noteOpen, setNoteOpen] = useState(false)
  const [tipOpen, setTipOpen] = useState(false)

  useEffect(() => {
    if (external || !activeId || !atRest(status) || running) return
    let stale = false
    const check = () =>
      api.predictColdWrite(activeId).then(
        (risk) => {
          if (!stale)
            setForecast(activeId, deriveForecast(risk, contextTokens, lastActiveAt, Date.now(), model))
        },
        () => {}
      )
    check()
    const t = setInterval(() => {
      if (!document.hidden) void check()
    }, 30_000)
    return () => {
      stale = true
      clearInterval(t)
    }
  }, [external, activeId, status, running, contextTokens, lastActiveAt, setForecast])

  useEffect(() => {
    setNoteOpen(false)
    setTipOpen(false)
  }, [activeId, visible])

  useEffect(() => {
    if (!noteOpen) return
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented || isComposing(e)) return
      e.preventDefault()
      setNoteOpen(false)
    }
    document.addEventListener('keydown', esc)
    return () => document.removeEventListener('keydown', esc)
  }, [noteOpen])

  const now = useNow(visible)

  if (external || !visible || !forecast || !activeId) return null

  const tokens = <b>~{fmtBurn(forecast.tokens)} tokens</b>
  const idleMs = lastActiveAt != null ? now - lastActiveAt : null
  const family = forecastFamily(forecast.reason, idleMs)
  const lead =
    family === 'away' ? (
      <>
        You’d been away {coarseIdle(idleMs!)}, so the session’s gone cold — next send re-writes{' '}
        {tokens}.
      </>
    ) : family === 'switch' ? (
      <>Switching models started a fresh cache, so your next send re-writes {tokens} cold.</>
    ) : (
      <>The session’s gone cold — next send re-writes {tokens}.</>
    )

  return (
    <>
      <div className="forecast" role="note">
        <span className="fc-lead">{lead}</span>
        <button
          className="fc-why"
          type="button"
          aria-expanded={noteOpen}
          aria-controls="coldNote"
          onClick={() => setNoteOpen((o) => !o)}
        >
          Why
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6">
            <path d="M6 4l4 4-4 4" />
          </svg>
        </button>
        <button
          className="fc-x"
          data-tip="Dismiss"
          aria-label="Dismiss forecast"
          onClick={() => dismissForecast(activeId)}
        >
          <svg fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
            <path d="m6 6 12 12M18 6 6 18" />
          </svg>
        </button>
      </div>
      {noteOpen && (
        <div className="coldnote" id="coldNote" role="region" aria-label="Why the cold write">
          <span className="lbl">Why this happens</span>
          <p>
            Claude keeps your session <b>warm</b> while you work, so each send stays cheap. When
            that warmth doesn’t carry over it goes <b>cold</b> — your next send re-writes the
            context once (~{fmtBurn(forecast.tokens)} tokens), then it’s warm again.
          </p>
          <p>{CLOSER[family]}</p>
          <div className="cn-tip">
            <button
              className="cn-tip-head"
              type="button"
              aria-expanded={tipOpen}
              aria-controls="cnTipMore"
              onClick={() => setTipOpen((o) => !o)}
            >
              <svg className="cn-chev" viewBox="0 0 10 10" strokeWidth="1.5">
                <path d="M3 1.5L7 5l-4 3.5" />
              </svg>
              The app can keep cold writes small for you
            </button>
            {tipOpen && (
              <div className="cn-more" id="cnTipMore">
                <p>
                  Auto-compact trims the conversation as the window fills, so your next reopen
                  re-writes fewer tokens cold — automatically, nothing for you to manage.
                </p>
                <button className="cn-cta" type="button" onClick={() => openSettings('claude')}>
                  Turn on Auto-compact
                  <svg viewBox="0 0 14 14" strokeWidth="1.5">
                    <path d="M5 3h6v6M11 3L4 10" />
                  </svg>
                </button>
                <p className="cn-manual">You can also compact any time from the composer.</p>
              </div>
            )}
          </div>
          <button className="cn-usage" type="button" onClick={openContextPanel}>
            See full usage
            <svg viewBox="0 0 14 14" strokeWidth="1.5">
              <path d="M5 3h6v6M11 3L4 10" />
            </svg>
          </button>
        </div>
      )}
    </>
  )
}
