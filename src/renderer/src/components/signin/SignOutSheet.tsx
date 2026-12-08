// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useState } from 'react'
import { useStore } from '../../store'
import { CloseButton, SheetFrame } from './SheetFrame'

type SignOutEngine = 'claude' | 'codex'

const NAME: Record<SignOutEngine, string> = { claude: 'Claude', codex: 'Codex' }

const SHARED: Record<SignOutEngine, string> = {
  claude: 'Claude Code keeps one login on this computer, so this signs out every Claude Code tool, your terminal too.',
  codex: 'Codex keeps one login on this computer, so this signs out every Codex tool, the Codex app and CLI too.'
}

export function SignOutSheet() {
  const target = useStore((s) => s.signIn)
  if (!target || target.engine === 'antigravity' || !target.signOut) return null
  return <SignOut engine={target.engine} />
}

function SignOut({ engine }: { engine: SignOutEngine }) {
  const close = useStore((s) => s.closeSignIn)
  const signOut = useStore((s) => s.signOut)
  const [step, setStep] = useState<'before' | 'working' | 'still'>('before')
  const working = step === 'working'
  const go = (): void => {
    setStep('working')
    void signOut(engine).then((out) => (out ? close() : setStep('still')))
  }
  return (
    <SheetFrame title={`Sign out of ${NAME[engine]}`} onClose={working ? () => {} : close}>
      <div className="si-body">
        <p>{SHARED[engine]}</p>
        {working && (
          <p className="si-wait" role="status">
            <span className="si-spin" aria-hidden="true" />
            Signing out…
          </p>
        )}
        {step === 'still' && <p className="si-fail">Still signed in.</p>}
      </div>
      <div className="sheet-actions">
        <button type="button" className="btn primary" disabled={working} onClick={go}>
          {step === 'still' ? 'Try again' : 'Sign out'}
        </button>
        <CloseButton label="Cancel" onClick={close} />
      </div>
    </SheetFrame>
  )
}
