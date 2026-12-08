// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useStore } from '../../store'
import { SheetTermViewport, TermGridProbe } from '../dock/terminal/TermViewport'
import { Cmd } from './Cmd'
import { SheetFrame } from './SheetFrame'
import { useAgyTerminalRun } from './useAgyTerminalRun'

export function AgyVerifySheet() {
  const close = useStore((s) => s.closeSignIn)
  const [term, run] = useAgyTerminalRun('verify')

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
