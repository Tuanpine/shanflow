// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { SendPlane } from '../icons'
import { useDropdown } from './useDropdown'
import { useSessionTrust } from './useSessionTrust'
import { BOX_TICK, CapSearch, matches } from './CapList'
import type { PillMenu } from './pill-menu'
import { trace } from '../lib/trace'

const log = trace('composer')

type Trust = ReturnType<typeof useSessionTrust>

function TrustPop({ trust, style }: { trust: Trust; style: CSSProperties }) {
  const { activeId, peers, isTrusted, togglePeer, setMany } = trust
  const [query, setQuery] = useState('')
  const shown = peers.filter((p) => matches(query, p.title, p.project))
  const clear = shown.some(isTrusted)
  return (
    <div className="pill-dropdown cmenu-trust" role="menu" aria-label="Trusted sessions" style={style}>
      <div className="trust-head">
        <span className="tp-title">Trusted sessions</span>
        {shown.length > 0 && (
          <button
            type="button"
            className="tp-all"
            data-tip={
              query ? 'Listed sessions' : 'This project’s sessions'
            }
            onClick={() => {
              log('trust-all', { sid: activeId, action: clear ? 'clear' : 'trust', shown: shown.length })
              setMany(
                shown.map((p) => p.id),
                !clear
              )
            }}
          >
            {clear ? 'Clear all' : 'Trust all'}
          </button>
        )}
      </div>
      <div className="tp-why">Message these sessions without a confirmation prompt.</div>
      {peers.length === 0 ? (
        <div className="tp-empty">No peer sessions to trust yet.</div>
      ) : (
        <>
          <CapSearch value={query} placeholder="Filter sessions…" label="Filter sessions" onChange={setQuery} />
          <div className="tp-list" role="group" aria-label="Sessions">
            {shown.map((p) => {
              const on = isTrusted(p)
              return (
                <button
                  key={p.id}
                  type="button"
                  role="checkbox"
                  aria-checked={on}
                  className={`t-row${on ? ' on' : ''}`}
                  data-tip={`#${p.title}`}
                  onClick={() => {
                    log('trust-peer', { sid: activeId, peer: p.id, on: !on })
                    togglePeer(p.id)
                  }}
                >
                  <span className="box" aria-hidden="true">
                    {BOX_TICK}
                  </span>
                  <span className="nm">#{p.title}</span>
                  {p.project && <span className="t-proj">{p.project}</span>}
                </button>
              )
            })}
            {shown.length === 0 && <div className="cap-empty">No sessions match.</div>}
          </div>
        </>
      )}
    </div>
  )
}

export function TrustPill({
  pillMenu,
  setPillMenu
}: {
  pillMenu: PillMenu
  setPillMenu: (fn: (m: PillMenu) => PillMenu) => void
}) {
  const trust = useSessionTrust()
  const { triggerRef, style } = useDropdown(pillMenu === 'trust', 300)

  if (!trust.activeId) return null

  return (
    <div className="pill-wrapper">
      <button
        ref={triggerRef}
        type="button"
        className="pill trust-pill"
        data-tip="Trusted sessions"
        aria-label={`Trusted sessions, ${trust.trustCount} trusted`}
        aria-haspopup="menu"
        aria-expanded={pillMenu === 'trust'}
        onClick={() => setPillMenu((m) => (m === 'trust' ? null : 'trust'))}
      >
        <SendPlane />
        <span className="w">trust</span>
        {trust.trustCount > 0 && <span className="trust-pill-count">{trust.trustCount}</span>}
      </button>
      {pillMenu === 'trust' && style && createPortal(<TrustPop trust={trust} style={style} />, document.body)}
    </div>
  )
}
