// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useState } from 'react'
import type { PushFailure as Failure, PushFix, PushFixRequest } from '@shared/protocol'
import { InlineConfirm } from '../../lib/overlay/InlineConfirm'
import { useCopyFeedback } from '../../lib/clipboard'
import { VcsOutput } from '../../../review/VcsOutput'
import { PassphraseForm, TokenForm, TrustHost } from './CredentialForms'
import { BranchForm, DeviceCode, PublishForm } from './GitHubForms'
import { FIX_LABEL, failureCopy, pushHost } from './pushCopy'
import type { PushFlow } from './usePushFlow'
import './push-failure.css'

const OfflineGlyph = (): React.JSX.Element => (
  <svg fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 16 16">
    <path d="M2 6.5S4.5 3.5 8 3.5s6 3 6 3M4.5 9S6 7.5 8 7.5s3.5 1.5 3.5 1.5M8 12v.1M2 2l12 12" />
  </svg>
)
const FailGlyph = (): React.JSX.Element => (
  <svg fill="none" stroke="currentColor" strokeWidth={1.6} viewBox="0 0 16 16">
    <path d="M4 4l8 8M12 4l-8 8" />
  </svg>
)

function UseHttpsConfirm({
  failure,
  busy,
  onConfirm,
  onCancel
}: {
  failure: Failure
  busy: boolean
  onConfirm: () => void
  onCancel: () => void
}): React.JSX.Element {
  const undo = `git remote set-url ${failure.remote} ${failure.url ?? ''}`
  const { copied, copy } = useCopyFeedback(() => undo)
  return (
    <InlineConfirm className="pushf-step" label="Switch to HTTPS" onCancel={onCancel}>
      <div className="pushf-q">Switch {failure.remote} to HTTPS?</div>
      <div className="pushf-urls">
        <code>{failure.url}</code> → <code>{failure.httpsUrl}</code>
      </div>
      <div className="pushf-undo">
        To undo: <code>{undo}</code>
        <button type="button" className="pushf-copy" onClick={copy}>
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <div className="pushf-actions">
        <button type="button" className="btn primary" autoFocus disabled={busy} onClick={onConfirm}>
          {busy ? 'Pushing…' : 'Switch and push'}
        </button>
        <button type="button" className="btn" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </InlineConfirm>
  )
}

function Detail({ text }: { text: string }): React.JSX.Element {
  if (!text.includes('\n')) return <div className="pushf-detail">{text}</div>
  return (
    <div className="pushf-out">
      <VcsOutput text={text} />
    </div>
  )
}

const STEPS = ['use-https', 'paste-token', 'enter-passphrase', 'trust-host', 'publish-github', 'create-branch'] as const
type Step = (typeof STEPS)[number]
const isStep = (fix: PushFix): fix is Step => (STEPS as readonly PushFix[]).includes(fix)

function StepView({
  step,
  flow,
  failure,
  close
}: {
  step: Step
  flow: PushFlow
  failure: Failure
  close: () => void
}): React.JSX.Element | null {
  const submit = (req: PushFixRequest): void =>
    void flow.fix(req).then((r) => {
      if (r?.kind !== 'failed' || !r.failure.fixes.includes(step)) close()
    })
  const props = { busy: flow.busy, onCancel: close, onSubmit: submit }
  switch (step) {
    case 'use-https':
      return <UseHttpsConfirm failure={failure} busy={flow.busy} onConfirm={() => submit({ fix: 'use-https' })} onCancel={close} />
    case 'paste-token':
      return <TokenForm {...props} host={pushHost(failure.url)} />
    case 'enter-passphrase':
      return <PassphraseForm {...props} keyPath={failure.keyPath ?? 'your SSH key'} />
    case 'trust-host':
      return failure.hostKey ? <TrustHost {...props} hostKey={failure.hostKey} /> : null
    case 'publish-github':
      return <PublishForm {...props} defaultName={failure.repoName ?? ''} />
    case 'create-branch':
      return <BranchForm {...props} />
  }
}

export function PushFailure({ flow }: { flow: PushFlow }): React.JSX.Element | null {
  const [step, setStep] = useState<Step | null>(null)
  const f = flow.failure
  if (!f) return null
  const copy = failureCopy(f)

  const choose = (fix: PushFix): void => {
    if (isStep(fix)) return setStep(fix)
    if (fix === 'retry') return void flow.push()
    void flow.fix({ fix })
  }

  const note = flow.note
  const actions =
    note?.kind === 'device-code' ? (
      <DeviceCode code={note.code} onCancel={() => void flow.fix({ fix: 'github-sign-in-cancel' })} />
    ) : note?.kind === 'key-copied' ? (
      <>
        <div className="pushf-note">Key copied. Paste it on the GitHub page that opened, then retry.</div>
        <div className="pushf-actions">
          <button type="button" className="btn primary" disabled={flow.busy} onClick={() => void flow.push()}>
            {flow.busy ? 'Pushing…' : 'Retry'}
          </button>
          <button type="button" className="btn" disabled={flow.busy} onClick={flow.dismiss}>
            Dismiss
          </button>
        </div>
      </>
    ) : (
      <div className="pushf-actions">
        {f.fixes.map((fix, i) => (
          <button
            key={fix}
            type="button"
            className={i === 0 ? 'btn primary' : 'btn'}
            disabled={flow.busy}
            onClick={() => choose(fix)}
          >
            {FIX_LABEL[fix]}
          </button>
        ))}
        <button type="button" className="btn" disabled={flow.busy} onClick={flow.dismiss}>
          Dismiss
        </button>
      </div>
    )

  return (
    <div className={`push-failure ${copy.tone}`} role={copy.tone === 'error' ? 'alert' : 'status'}>
      <div className="pushf-head">
        {copy.tone === 'neutral' ? <OfflineGlyph /> : <FailGlyph />}
        <div className="pushf-text">
          <div className="pushf-title">{copy.title}</div>
          {copy.body && <div className="pushf-body">{copy.body}</div>}
        </div>
      </div>
      {f.detail && <Detail text={f.detail} />}
      {step ? (
        <StepView step={step} flow={flow} failure={f} close={() => setStep(null)} />
      ) : (
        actions
      )}
    </div>
  )
}
