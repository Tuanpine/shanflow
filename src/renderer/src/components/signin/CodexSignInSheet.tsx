// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useState } from 'react'
import type { EngineAuth } from '@shared/protocol'
import { useStore } from '../../store'
import { useCopyFeedback } from '../lib/clipboard'
import { CODEX_LOGIN_CMD, checkKindFor, loginCmd } from '../engines/engine-copy'
import { CodexSetUp, needsSetUp } from './CodexSetUp'
import { CloseButton, SheetFrame } from './SheetFrame'
import { useCodexSignIn, type CodexSignIn } from './useCodexSignIn'

const DEVICE_PAGE = 'auth.openai.com/codex/device'

type Tab = 'chatgpt' | 'apiKey'

export function CodexSignInSheet() {
  const target = useStore((s) => s.signIn)
  return target?.engine === 'codex' ? <Sheet tab={target.tab ?? 'chatgpt'} /> : null
}

function Sheet({ tab }: { tab: Tab }) {
  const auth = useStore((s) => s.engineAuth.codex)
  useCloseOnReady()
  return auth && needsSetUp(auth) ? <CodexSetUp auth={auth} /> : <SignIn initial={tab} auth={auth} />
}

function useCloseOnReady(): void {
  const ready = useStore((s) => s.engineAuth.codex?.state === 'ready')
  const close = useStore((s) => s.closeSignIn)
  const [openedReady] = useState(ready)
  useEffect(() => {
    if (ready && !openedReady) close()
  }, [ready, openedReady, close])
}

function SignIn({ initial, auth }: { initial: Tab; auth: EngineAuth | undefined }) {
  const [tab, setTab] = useState<Tab>(initial)
  const flow = useCodexSignIn()
  return (
    <SheetFrame title="Sign in to Codex" onClose={flow.cancel}>
      <div className="si-body">
        {flow.step.at === 'before' && <TabSeg tab={tab} setTab={setTab} />}
        <SignInBody flow={flow} tab={tab} auth={auth} />
      </div>
      {flow.step.at === 'unavailable' ? <CheckAgain close={flow.cancel} /> : <SignInActions flow={flow} tab={tab} />}
    </SheetFrame>
  )
}

function TabSeg({ tab, setTab }: { tab: Tab; setTab: (t: Tab) => void }) {
  const button = (t: Tab, label: string) => (
    <button type="button" role="tab" aria-selected={tab === t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>
      {label}
    </button>
  )
  return (
    <div className="seg" role="tablist" aria-label="Sign in with">
      {button('chatgpt', 'ChatGPT')}
      {button('apiKey', 'API key')}
    </div>
  )
}

function SignInBody({ flow, tab, auth }: { flow: CodexSignIn; tab: Tab; auth: EngineAuth | undefined }) {
  const { step } = flow
  switch (step.at) {
    case 'browser':
      return (
        <>
          <Waiting line="Waiting for your browser…" />
          <p className="si-small">
            <button type="button" className="si-link" onClick={() => flow.begin('device')}>
              Browser didn’t open?
            </button>
          </p>
        </>
      )
    case 'code':
      return (
        <>
          <Waiting line="Waiting for you to enter the code…" />
          <DeviceCode url={step.url} code={step.code} />
        </>
      )
    case 'unavailable':
      return <RunInTerminal cmd={auth ? loginCmd(auth).cmd : CODEX_LOGIN_CMD} />
    case 'failed':
      return (
        <p className="si-fail" data-tip={step.message}>
          Couldn’t sign in.
        </p>
      )
    default:
      return tab === 'chatgpt' ? <p>Use your ChatGPT account. Codex keeps the login.</p> : <KeyForm flow={flow} />
  }
}

function Waiting({ line }: { line: string }) {
  return (
    <p className="si-wait" role="status">
      <span className="si-spin" aria-hidden="true" />
      {line}
    </p>
  )
}

function DeviceCode({ url, code }: { url: string; code: string }) {
  const { copied, copy } = useCopyFeedback(() => code)
  return (
    <div className="si-paste">
      <span>
        Open <b>{DEVICE_PAGE}</b> and enter this code.
      </span>
      <div className="si-code">
        <b>{code}</b>
        <button type="button" className="btn sm" onClick={copy}>
          {copied ? 'Copied' : 'Copy'}
        </button>
        <button type="button" className="btn sm" data-tip={`Opens ${DEVICE_PAGE} in your browser`} onClick={() => window.open(url, '_blank')}>
          Open page ↗
        </button>
      </div>
    </div>
  )
}

function KeyForm({ flow }: { flow: CodexSignIn }) {
  return (
    <>
      <p>
        Billed per use to your OpenAI account, separate from any ChatGPT plan. The key goes to Codex; ShanFlow keeps no copy.
      </p>
      <form
        id="si-key"
        onSubmit={(e) => {
          e.preventDefault()
          const key = new FormData(e.currentTarget).get('key')?.toString().trim() ?? ''
          e.currentTarget.reset()
          if (key) flow.submitKey(key)
        }}
      >
        <input name="key" type="password" className="si-field" placeholder="sk-…" aria-label="OpenAI API key" spellCheck={false} autoComplete="off" />
      </form>
    </>
  )
}

function RunInTerminal({ cmd }: { cmd: string }) {
  const { copied, copy } = useCopyFeedback(() => cmd)
  return (
    <>
      <p>Run this in a terminal, then check again.</p>
      <span className="si-cmd">
        {cmd}
        <button type="button" onClick={copy}>
          {copied ? 'Copied' : 'Copy'}
        </button>
      </span>
    </>
  )
}

function SignInActions({ flow, tab }: { flow: CodexSignIn; tab: Tab }) {
  const { step } = flow
  const idle = step.at === 'before' || step.at === 'sending'
  return (
    <div className="sheet-actions">
      {idle && tab === 'chatgpt' && (
        <button type="button" className="btn primary" onClick={() => flow.begin('chatgpt')}>
          Continue in browser
        </button>
      )}
      {idle && tab === 'apiKey' && (
        <button type="submit" form="si-key" className="btn primary" disabled={step.at === 'sending'}>
          Sign in
        </button>
      )}
      {step.at === 'failed' && (
        <button type="button" className="btn primary" onClick={flow.retry}>
          Try again
        </button>
      )}
      <CloseButton label={idle ? 'Close' : 'Cancel'} onClick={flow.cancel} />
    </div>
  )
}

function CheckAgain({ close }: { close: () => void }) {
  const check = useStore((s) => s.checkEngineAgain)
  const [still, setStill] = useState(false)
  const recheck = (): void => {
    setStill(false)
    void check(checkKindFor(useStore.getState().engineAuth.codex?.state)).then(() => setStill(useStore.getState().engineAuth.codex?.state !== 'ready'))
  }
  return (
    <div className="sheet-actions">
      {still && (
        <span className="si-still" role="status">
          Still signed out.
        </span>
      )}
      <button type="button" className="btn primary" onClick={recheck}>
        Check again
      </button>
      <CloseButton label="Close" onClick={close} />
    </div>
  )
}
