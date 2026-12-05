// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useState, type FormEvent } from 'react'
import { useCopyFeedback } from '../../lib/clipboard'
import { InlineConfirm } from '../../lib/overlay/InlineConfirm'
import { Actions, type StepProps, type Submit } from './CredentialForms'

export function DeviceCode({ code, onCancel }: { code: string; onCancel: () => void }): React.JSX.Element {
  const { copied, copy } = useCopyFeedback(() => code)
  return (
    <InlineConfirm className="pushf-step" label="Sign in with GitHub" onCancel={onCancel}>
      <div className="pushf-code-row">
        <code className="pushf-code">{code}</code>
        <button type="button" className="pushf-copy" autoFocus onClick={copy}>
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <div className="pushf-note">Enter this code on the GitHub page that opened.</div>
      <div className="pushf-wait" role="status">
        Waiting for GitHub…
      </div>
      <div className="pushf-actions">
        <button type="button" className="btn" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </InlineConfirm>
  )
}

export function PublishForm({
  defaultName,
  busy,
  onSubmit,
  onCancel
}: StepProps & { defaultName: string; onSubmit: Submit<'publish-github'> }): React.JSX.Element {
  const [name, setName] = useState(defaultName)
  const [priv, setPriv] = useState(true)
  const submit = (e: FormEvent): void => {
    e.preventDefault()
    if (name.trim()) onSubmit({ fix: 'publish-github', name: name.trim(), private: priv })
  }
  return (
    <InlineConfirm className="pushf-step" label="Publish to GitHub" onCancel={onCancel}>
      <form className="pushf-form" onSubmit={submit}>
        <label className="pushf-field">
          <span>Repo name</span>
          <input autoFocus autoComplete="off" spellCheck={false} value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="pushf-check">
          <input type="checkbox" checked={priv} onChange={(e) => setPriv(e.target.checked)} />
          Private
        </label>
        <Actions busy={busy} label="Publish" busyLabel="Publishing…" onCancel={onCancel} />
      </form>
    </InlineConfirm>
  )
}

export function BranchForm({ busy, onSubmit, onCancel }: StepProps & { onSubmit: Submit<'create-branch'> }): React.JSX.Element {
  const [name, setName] = useState('')
  const submit = (e: FormEvent): void => {
    e.preventDefault()
    if (name.trim()) onSubmit({ fix: 'create-branch', name: name.trim() })
  }
  return (
    <InlineConfirm className="pushf-step" label="Create branch" onCancel={onCancel}>
      <form className="pushf-form" onSubmit={submit}>
        <label className="pushf-field">
          <span>Branch name</span>
          <input autoFocus autoComplete="off" spellCheck={false} value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <Actions busy={busy} label="Create and push" onCancel={onCancel} />
      </form>
    </InlineConfirm>
  )
}
