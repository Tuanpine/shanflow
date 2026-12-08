// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { lazy, Suspense, useState } from 'react'
import { useStore } from '../../store'
import { useCopyFeedback } from '../lib/clipboard'
import { isMacPlatform } from '../lib/keyboard'
import { BrowserLink, useTerminalLink } from './BrowserLink'
import { Cmd } from './Cmd'
import { CloseButton, SheetFrame } from './SheetFrame'
import { useConsoleSignIn, type ConsoleFailure, type ConsoleSignIn } from './useConsoleSignIn'
import { usePlanTerminal, type PlanTerminal } from './usePlanTerminal'

const INSTALL_GUIDE = 'https://code.claude.com/docs/en/setup'
const installCmd = (): string => (isMacPlatform() ? 'curl -fsSL https://claude.ai/install.sh | bash' : 'irm https://claude.ai/install.ps1 | iex')

type Way = 'plan' | 'console'

const SheetTermViewport = lazy(() => import('../dock/terminal/TermViewport').then((m) => ({ default: m.SheetTermViewport })))
const TermGridProbe = lazy(() => import('../dock/terminal/TermViewport').then((m) => ({ default: m.TermGridProbe })))

export function SignInSheet() {
  const open = useStore((s) => s.signIn?.engine === 'claude' && !s.signIn.signOut)
  return open ? <Sheet /> : null
}

function Sheet() {
  const [way, setWay] = useState<Way>('plan')
  const flow = useConsoleSignIn()
  const plan = usePlanTerminal()
  const installed = useStore((s) => s.claudeCodeInstalled)
  const inTerminal = way === 'plan' && plan.step.at !== 'before'
  const running = plan.step.at === 'starting' || plan.step.at === 'installing' || plan.step.at === 'signing-in'
  const waiting = way === 'console' && flow.step.at !== 'before'
  return (
    <SheetFrame title={installed ? 'Sign in to Claude' : 'Set up Claude'} wide={inTerminal} onClose={running ? () => {} : flow.cancel}>
      <div className="si-body">
        {!waiting && !inTerminal && <WaySeg way={way} setWay={setWay} />}
        {way === 'plan' ? <PlanBody plan={plan} /> : <ConsoleBody flow={flow} />}
      </div>
      {way === 'plan' ? <PlanActions plan={plan} close={flow.cancel} /> : <ConsoleActions flow={flow} />}
    </SheetFrame>
  )
}

function WaySeg({ way, setWay }: { way: Way; setWay: (w: Way) => void }) {
  const tab = (w: Way, label: string) => (
    <button type="button" role="tab" aria-selected={way === w} className={way === w ? 'on' : ''} onClick={() => setWay(w)}>
      {label}
    </button>
  )
  return (
    <div className="seg" role="tablist" aria-label="Sign in with">
      {tab('plan', 'Claude plan')}
      {tab('console', 'API')}
    </div>
  )
}

const OtherWays = () => (
  <a href={INSTALL_GUIDE} target="_blank" rel="noreferrer" data-tip="Opens the Claude Code install guide in your browser">
    Other ways ↗
  </a>
)

function PlanBody({ plan }: { plan: PlanTerminal }) {
  const { step } = plan
  const installed = useStore((s) => s.claudeCodeInstalled)
  const link = useTerminalLink(step.at === 'signing-in' ? step.terminalId : null)
  if (step.at === 'before') return <PlanLead open={plan.manual} toggle={plan.toggleManual} />
  const ended = step.at === 'ended' || step.at === 'install-failed'
  const installing = step.at === 'installing' || (step.at === 'starting' && !installed)
  return (
    <>
      {step.at === 'ended' && <p className="si-fail">Still signed out.</p>}
      {step.at === 'install-failed' && (
        <p className="si-fail">
          Couldn’t install Claude Code. <OtherWays />
        </p>
      )}
      {!ended && (
        <p className="si-wait" role="status">
          <span className="si-spin" aria-hidden="true" />
          {installing ? 'Installing Claude Code…' : 'Finish signing in below.'}
        </p>
      )}
      {link && <BrowserLink link={link} />}
      <div className={`si-term${ended ? ' ended' : ''}`}>
        <Suspense fallback={null}>
          {'terminalId' in step ? <SheetTermViewport terminalId={step.terminalId} grid={step.grid} /> : <TermGridProbe onGrid={plan.run} />}
        </Suspense>
      </div>
    </>
  )
}

function PlanLead({ open, toggle }: { open: boolean; toggle: () => void }) {
  const installed = useStore((s) => s.claudeCodeInstalled)
  return (
    <>
      <p>Sign in through Claude Code. ShanFlow uses the same login.</p>
      <button type="button" className="si-link si-more" aria-expanded={open} onClick={toggle}>
        {open ? 'Hide steps' : 'Manual steps'}
      </button>
      {open && (
        <ol className="si-steps">
          {!installed && (
            <li className="si-step-cmd">
              <span>Install Claude Code</span>
              <Cmd text={installCmd()} />
            </li>
          )}
          <li>
            <span>Run it in a terminal</span>
            <Cmd text="claude" />
          </li>
          <li>
            <span>Sign in with your Claude account</span>
          </li>
        </ol>
      )}
    </>
  )
}

function PlanActions({ plan, close }: { plan: PlanTerminal; close: () => void }) {
  const { step } = plan
  const installed = useStore((s) => s.claudeCodeInstalled)
  if (step.at === 'starting' || step.at === 'installing' || step.at === 'signing-in') {
    return (
      <div className="sheet-actions">
        <button type="button" className="btn" onClick={plan.cancel}>
          Cancel
        </button>
      </div>
    )
  }
  const [label, tip] =
    step.at === 'before'
      ? installed
        ? ['Sign in', 'Signs in with Claude Code, here']
        : ['Start setup', 'Installs Claude Code, then signs in, here']
      : [step.at === 'ended' ? 'Start again' : 'Try again', undefined]
  return (
    <div className="sheet-actions">
      <button type="button" className="btn primary" data-tip={tip} onClick={plan.start}>
        {label}
      </button>
      <CloseButton label="Close" onClick={close} />
    </div>
  )
}

function ConsoleBody({ flow }: { flow: ConsoleSignIn }) {
  const { step } = flow
  if (step.at === 'before') return <p>Billed per use to your Anthropic Console account, separate from any Claude plan.</p>
  if (step.at === 'failed') return <FailureLine failure={step.failure} />
  return (
    <>
      <p className="si-wait" role="status">
        <span className="si-spin" aria-hidden="true" />
        Waiting for your browser…
      </p>
      {step.link === null ? (
        <p className="si-small">
          <button type="button" className="si-link" onClick={flow.showLink}>
            Browser didn’t open?
          </button>
        </p>
      ) : (
        <PasteCode flow={flow} link={step.link} badCode={step.badCode} />
      )}
    </>
  )
}

function PasteCode({ flow, link, badCode }: { flow: ConsoleSignIn; link: string; badCode: boolean }) {
  const { copied, copy } = useCopyFeedback(() => link)
  return (
    <form
      className="si-paste"
      id="si-paste"
      onSubmit={(e) => {
        e.preventDefault()
        flow.submitCode(new FormData(e.currentTarget).get('code')?.toString() ?? '')
      }}
    >
      <span>Open this link in a browser, then paste the code it shows.</span>
      <span>
        <button type="button" className="btn sm" onClick={copy}>
          {copied ? 'Copied' : 'Copy link'}
        </button>
      </span>
      <input name="code" className={`si-field${badCode ? ' bad' : ''}`} aria-label="Code" spellCheck={false} autoComplete="off" />
      {badCode && <p className="si-err">That’s not the whole code. Copy all of it and paste again.</p>}
    </form>
  )
}

const FAILURE_LINE: Record<ConsoleFailure['reason'], string> = {
  other: 'Couldn’t sign in.',
  network: 'Couldn’t reach Anthropic. Check your connection.',
  exchange: 'Couldn’t finish signing in.',
  'on-hold': 'This account is on hold.',
  managed: 'This computer’s settings need a different sign-in. Ask your admin.'
}

function FailureLine({ failure }: { failure: ConsoleFailure }) {
  return (
    <p className="si-fail" data-tip={failure.message}>
      {FAILURE_LINE[failure.reason]}
      {failure.url && (
        <>
          {' '}
          <a href={failure.url} target="_blank" rel="noreferrer">
            View details ↗
          </a>
        </>
      )}
    </p>
  )
}

function ConsoleActions({ flow }: { flow: ConsoleSignIn }) {
  const { step } = flow
  return (
    <div className="sheet-actions">
      {step.at === 'before' && (
        <button type="button" className="btn primary" onClick={flow.begin}>
          Continue in browser
        </button>
      )}
      {step.at === 'failed' && (
        <button type="button" className="btn primary" onClick={flow.begin}>
          Try again
        </button>
      )}
      {step.at === 'waiting' && step.link !== null && (
        <button type="submit" form="si-paste" className="btn primary">
          Sign in
        </button>
      )}
      <CloseButton label={step.at === 'before' ? 'Close' : 'Cancel'} onClick={flow.cancel} />
    </div>
  )
}
