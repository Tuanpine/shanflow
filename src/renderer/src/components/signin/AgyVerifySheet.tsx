// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useRef, useState } from 'react'
import { useStore } from '../../store'
import { SheetTermViewport, TermGridProbe } from '../dock/terminal/TermViewport'
import { disposeHost, type TermGrid } from '../dock/terminal/termHosts'
import { Cmd } from './Cmd'
import { SheetFrame } from './SheetFrame'

type VerifyTerm = { terminalId: string; grid: TermGrid } | 'manual' | null

export function AgyVerifySheet() {
  const close = useStore((s) => s.closeSignIn)
  const [term, run] = useVerifyRun()

  return (
    <SheetFrame title="Verify your Google account" wide onClose={() => {}}>
      <div className="si-body">
        {term === 'manual' ? (
          <p className="si-fail">
            Couldn’t open a terminal here. Run this in your own, then open the link it shows:
            <Cmd text="agy" />
          </p>
        ) : (
          <p>Antigravity’s CLI checks your account below. If it shows a Google link, open it and verify, then Close and Retry.</p>
        )}
        {term !== 'manual' && (
          <div className="si-term">
            {term ? <SheetTermViewport terminalId={term.terminalId} grid={term.grid} /> : <TermGridProbe onGrid={run} />}
          </div>
        )}
      </div>
      <div className="sheet-actions">
        <button type="button" className="btn" onClick={close}>
          Close
        </button>
      </div>
    </SheetFrame>
  )
}

function useVerifyRun(): [VerifyTerm, (grid: TermGrid) => void] {
  const [term, setTerm] = useState<VerifyTerm>(null)
  const asked = useRef(false)
  const live = useRef(true)
  const started = useRef<string | null>(null)

  useEffect(() => {
    live.current = true
    return () => {
      live.current = false
      if (started.current !== null) end(started.current)
    }
  }, [])

  const run = (grid: TermGrid): void => {
    if (asked.current) return
    asked.current = true
    void window.api.startAgySignInTerminal(grid, 'verify').then((res) => {
      if (!('terminalId' in res)) return setTerm('manual')
      if (!live.current) return end(res.terminalId)
      started.current = res.terminalId
      setTerm({ terminalId: res.terminalId, grid })
    })
  }
  return [term, run]
}

function end(terminalId: string): void {
  void window.api.closeTerminal(terminalId)
  disposeHost(terminalId)
}
