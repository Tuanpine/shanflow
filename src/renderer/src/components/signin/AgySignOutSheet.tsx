// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useState } from 'react'
import type { EngineAuth } from '@shared/protocol'
import { AGY_LOGOUT_CMD } from '@shared/antigravity'
import { useStore } from '../../store'
import { SheetTermViewport, TermGridProbe } from '../dock/terminal/TermViewport'
import { onTermExit } from '../dock/terminal/termHosts'
import { Cmd } from './Cmd'
import { SheetFrame } from './SheetFrame'
import { useAgyTerminalRun } from './useAgyTerminalRun'

export const SIGN_OUT_LATE_MS = 60_000

export function AgySignOutSheet({ auth }: { auth: EngineAuth }) {
  const close = useStore((s) => s.closeSignIn)
  const [attempt, setAttempt] = useState(0)
  const out = auth.state === 'signed-out'
  useEffect(() => {
    if (out) close()
  }, [out, close])
  return out ? null : <SignOutRun key={attempt} retry={() => setAttempt(attempt + 1)} />
}

function SignOutRun({ retry }: { retry: () => void }) {
  const close = useStore((s) => s.closeSignIn)
  const loadEngineAuth = useStore((s) => s.loadEngineAuth)
  const [term, run] = useAgyTerminalRun('logout')
  const [late, setLate] = useState(false)
  const [ended, setEnded] = useState(false)
  const manual = term === 'manual'

  useEffect(() => {
    const timer = setTimeout(() => setLate(true), SIGN_OUT_LATE_MS)
    return () => clearTimeout(timer)
  }, [])
  const terminalId = term && !manual ? term.terminalId : null
  useEffect(() => {
    if (terminalId === null) return
    return onTermExit(terminalId, () => void loadEngineAuth('restart', 'antigravity').then(() => setEnded(true)))
  }, [terminalId, loadEngineAuth])

  return (
    <SheetFrame title="Sign out of Antigravity" wide onClose={ended || manual ? close : () => {}}>
      <div className="si-body">
        <p>Antigravity’s CLI keeps one Google login on this computer, so this signs it out everywhere, your terminal too.</p>
        {manual ? (
          <p className="si-fail">
            Couldn’t open a terminal here. Run this in your own, type {AGY_LOGOUT_CMD}, then Check again:
            <Cmd text="agy" />
          </p>
        ) : ended ? (
          <p className="si-fail">Still signed in.</p>
        ) : (
          <p className="si-wait" role="status">
            <span className="si-spin" aria-hidden="true" />
            {late ? `Still signed in. Type ${AGY_LOGOUT_CMD} below.` : 'Signing out… If agy asks to trust the folder, answer it below.'}
          </p>
        )}
        {!manual && (
          <div className={`si-term${ended ? ' ended' : ''}`}>
            {term ? <SheetTermViewport terminalId={term.terminalId} grid={term.grid} /> : <TermGridProbe onGrid={run} />}
          </div>
        )}
      </div>
      <div className="sheet-actions">
        {ended && (
          <button type="button" className="btn primary" onClick={retry}>
            Try again
          </button>
        )}
        {manual && (
          <button type="button" className="btn primary" onClick={() => void loadEngineAuth('restart', 'antigravity')}>
            Check again
          </button>
        )}
        <button type="button" className="btn" onClick={close}>
          {ended || manual ? 'Close' : 'Cancel'}
        </button>
      </div>
    </SheetFrame>
  )
}
