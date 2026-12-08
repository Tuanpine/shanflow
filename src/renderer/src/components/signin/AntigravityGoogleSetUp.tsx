// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { EngineAuth } from '@shared/protocol'
import { AGY_INSTALL_CMD } from '@shared/antigravity'
import { useStore } from '../../store'
import { isMacPlatform } from '../lib/keyboard'
import { SheetTermViewport, TermGridProbe } from '../dock/terminal/TermViewport'
import { AgySignOutSheet } from './AgySignOutSheet'
import { AgyVerifySheet } from './AgyVerifySheet'
import { AGY_INSTALL_URL, AGY_LOGIN_CMD, BUTTON } from '../engines/engine-copy'
import { engineReason } from '../engines/engine-words'
import { EngineCopy, useCheckAgain, useEngineRecheck } from '../newsession/EngineNotice'
import { Cmd } from './Cmd'
import { CloseButton, SheetFrame } from './SheetFrame'
import { useAgySignIn, type AgySignIn, type AgyStep } from './useAgySignIn'
import { useCloseOnReady } from './useCloseOnReady'
import { BrowserLink, useTerminalLink } from './BrowserLink'

export function AntigravitySetUpSheet() {
  const target = useStore((s) => s.signIn)
  const auth = useStore((s) => s.engineAuth.antigravity)
  if (target?.engine !== 'antigravity') return null
  if (target.verify) return <AgyVerifySheet />
  if (!auth) return null
  return target.signOut ? <AgySignOutSheet auth={auth} /> : <GoogleSetUp auth={auth} />
}

const installCmd = (): string => (isMacPlatform() ? AGY_INSTALL_CMD.posix : AGY_INSTALL_CMD.windows)

const RUNNING: ReadonlySet<AgyStep['at']> = new Set(['starting', 'installing', 'signing-in'])

function GoogleSetUp({ auth }: { auth: EngineAuth }) {
  const closeSheet = useStore((s) => s.closeSignIn)
  const signIn = useAgySignIn()
  useEngineRecheck(true)
  useCloseOnReady(auth.state === 'ready', closeSheet)
  const inTerminal = signIn.step.at !== 'before'
  const running = RUNNING.has(signIn.step.at)
  return (
    <SheetFrame title={auth.state === 'missing' ? 'Set up Antigravity' : 'Sign in to Antigravity'} wide={inTerminal} onClose={running ? () => {} : closeSheet}>
      <div className="si-body">
        <GoogleBody auth={auth} signIn={signIn} />
      </div>
      <GoogleActions auth={auth} signIn={signIn} close={closeSheet} />
    </SheetFrame>
  )
}

const canSetUp = (auth: EngineAuth): boolean => auth.state === 'missing' || auth.state === 'signed-out' || auth.state === 'rejected'

function GoogleBody({ auth, signIn }: { auth: EngineAuth; signIn: AgySignIn }) {
  if (auth.state === 'ready') return <p>Signed in with your Google account.</p>
  if (signIn.step.at !== 'before') return <TerminalBody signIn={signIn} missing={auth.state === 'missing'} />
  if (!canSetUp(auth)) {
    const reason = engineReason(auth)
    return reason ? <EngineCopy text={reason} /> : null
  }
  const missing = auth.state === 'missing'
  return (
    <>
      <p>Sign in with your Google account through Antigravity’s CLI. ShanFlow never sees the login.</p>
      <button type="button" className="si-link si-more" aria-expanded={signIn.manual} onClick={signIn.toggleManual}>
        {signIn.manual ? 'Hide steps' : 'Manual steps'}
      </button>
      {signIn.manual && (
        <ol className="si-steps">
          {missing && (
            <li className="si-step-cmd">
              <span>Install Antigravity’s CLI</span>
              <Cmd text={installCmd()} />
            </li>
          )}
          <li className="si-step-cmd">
            <span>Run it in a terminal</span>
            <Cmd text={AGY_LOGIN_CMD} />
          </li>
          <li>
            <span>Sign in with your Google account</span>
          </li>
        </ol>
      )}
    </>
  )
}

function TerminalBody({ signIn, missing }: { signIn: AgySignIn; missing: boolean }) {
  const { step } = signIn
  const ended = step.at === 'ended' || step.at === 'install-failed'
  const installing = step.at === 'installing' || (step.at === 'starting' && missing)
  const link = useTerminalLink(step.at === 'signing-in' ? step.terminalId : null)
  return (
    <>
      {step.at === 'ended' && <p className="si-fail">Still signed out.</p>}
      {step.at === 'install-failed' && (
        <p className="si-fail">
          Couldn’t install Antigravity’s CLI.{' '}
          <a className="si-link" href={AGY_INSTALL_URL} target="_blank" rel="noreferrer">
            Install guide ↗
          </a>
        </p>
      )}
      {!ended && (
        <p className="si-wait" role="status">
          <span className="si-spin" aria-hidden="true" />
          {installing ? 'Installing Antigravity’s CLI, then sign in below.' : 'Finish signing in below.'}
        </p>
      )}
      {link && <BrowserLink link={link} />}
      <div className={`si-term${ended ? ' ended' : ''}`}>
        {'terminalId' in step ? <SheetTermViewport terminalId={step.terminalId} grid={step.grid} /> : <TermGridProbe onGrid={signIn.run} />}
      </div>
    </>
  )
}

function GoogleActions({ auth, signIn, close }: { auth: EngineAuth; signIn: AgySignIn; close: () => void }) {
  const checking = useStore((s) => s.engineChecking)
  const checkAgain = useCheckAgain('antigravity')
  const { step } = signIn
  if (RUNNING.has(step.at)) {
    return (
      <div className="sheet-actions">
        <button type="button" className="btn" onClick={signIn.cancel}>
          Cancel
        </button>
      </div>
    )
  }
  const [label, tip] =
    step.at === 'before'
      ? auth.state === 'missing'
        ? ['Start setup', 'Installs Antigravity’s CLI with Google’s installer, then signs in, here']
        : ['Sign in', undefined]
      : [step.at === 'ended' ? 'Start again' : 'Try again', undefined]
  return (
    <div className="sheet-actions">
      {canSetUp(auth) ? (
        <button type="button" className="btn primary" data-tip={tip} onClick={signIn.start}>
          {label}
        </button>
      ) : (
        auth.state !== 'ready' && (
          <button type="button" className="btn primary" disabled={checking} onClick={checkAgain}>
            {checking ? BUTTON.checking : BUTTON.check}
          </button>
        )
      )}
      <CloseButton label="Close" onClick={close} />
    </div>
  )
}
