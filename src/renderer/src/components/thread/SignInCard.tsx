// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useState } from 'react'
import { AGY_SIGN_IN_TITLE, AGY_VERIFY_TITLE, CLAUDE_SIGNED_OUT_TITLE, CODEX_SIGN_IN_TITLE, NO_CREDITS_TITLE, PAST_DUE_TITLE, subscriptionPastDue } from '@shared/sign-in-title'
import { useStore, type ThreadItem } from '../../store'
import { userPrompt } from '../../store/composer-return'
import { claudeSignedOut, liveSignInCard, type SignInCardKind } from '../../store/sign-in-state'
import type { SignInTarget } from '../../store/slices/sign-in'
import type { State } from '../../store/types'
import { USE_ANOTHER_KEY } from '../engines/engine-copy'
import { ChevronRight } from '../icons'
import { DcHead, DcRecord, DecisionCard, type DcKind } from './gates/DecisionCard'
import { useThreadSession } from './thread-engine'

interface SignInAction {
  label: string
  tip: string
  open: (s: State) => void
}

const signIn = (target: SignInTarget) => (s: State): void => s.openSignIn('thread', target)

const ACTION: Record<SignInCardKind, SignInAction> = {
  'claude': { label: 'Sign in', tip: 'Sign in to Claude', open: signIn({ engine: 'claude' }) },
  'signed-out': { label: 'Sign in', tip: 'Sign in to Codex', open: signIn({ engine: 'codex' }) },
  'expired': { label: 'Sign in', tip: 'Sign in to Codex', open: signIn({ engine: 'codex' }) },
  'key': { label: USE_ANOTHER_KEY, tip: 'Opens Sign in to Codex on the API key tab', open: signIn({ engine: 'codex', tab: 'apiKey' }) },
  'agy-google': { label: 'Sign in', tip: 'Sign in to Antigravity', open: signIn({ engine: 'antigravity' }) },
  'agy-verify': { label: 'Verify in agy…', tip: 'Opens Antigravity’s own CLI, which shows Google’s link', open: signIn({ engine: 'antigravity', verify: true }) }
}

function titleOf(kind: SignInCardKind): string {
  if (kind === 'claude') return CLAUDE_SIGNED_OUT_TITLE
  if (kind === 'agy-verify') return AGY_VERIFY_TITLE
  return kind === 'agy-google' ? AGY_SIGN_IN_TITLE : CODEX_SIGN_IN_TITLE[kind]
}

function stillOut(kind: SignInCardKind, s: State): boolean {
  if (kind === 'claude') return claudeSignedOut(s)
  if (kind === 'agy-google') return s.engineAuth.antigravity?.state !== 'ready'
  if (kind === 'agy-verify') return true
  return !s.codexFreshLogin && !(kind === 'signed-out' && s.engineAuth.codex?.state === 'ready')
}

export function SignInCard({ id, kind, message }: { id: string; kind: SignInCardKind; message: string }) {
  const sessionId = useThreadSession()
  const live = useStore((s) => liveSignInCard(s.threads[sessionId]) === id)
  const signedOut = useStore((s) => stillOut(kind, s))
  const retry = useRetry(sessionId)
  const title = titleOf(kind)
  if (!live) return <DcRecord kind="lock">{title}</DcRecord>
  const act = ACTION[kind]
  return (
    <DecisionCard className="signin-card">
      <EngineSaid message={message}>{title}</EngineSaid>
      <div className="dc-acts">
        {signedOut && (
          <button type="button" className="dc-btn primary" data-tip={act.tip} onClick={() => act.open(useStore.getState())}>
            {act.label}
          </button>
        )}
        {retry && (
          <button type="button" className={`dc-btn${signedOut ? '' : ' primary'}`} data-tip="Send it again" onClick={retry}>
            Retry
          </button>
        )}
      </div>
    </DecisionCard>
  )
}

export function EngineSaid({ message, kind = 'lock', children }: { message: string; kind?: DcKind; children: string }) {
  const [open, setOpen] = useState(false)
  const chev = (
    <button type="button" className="si-more" aria-expanded={open} data-tip="What the engine said" onClick={() => setOpen((o) => !o)}>
      <ChevronRight className={`ctx-chev${open ? ' open' : ''}`} />
    </button>
  )
  return (
    <>
      <DcHead kind={kind} after={chev}>
        {children}
      </DcHead>
      {open && <div className="ctx-body">{message}</div>}
    </>
  )
}

type UserItem = Extract<ThreadItem, { role: 'user' }>

function lastPrompt(thread: readonly ThreadItem[] | undefined): UserItem | undefined {
  return [...(thread ?? [])].reverse().find((it): it is UserItem => it.role === 'user')
}

export function useRetry(sessionId: string): (() => void) | undefined {
  const send = useStore((s) => s.sendComposed)
  const prompt = useStore((s) => lastPrompt(s.threads[sessionId]))
  return prompt && (() => void send({ sessionId, ...userPrompt(prompt), terminalOutput: prompt.terminalOutput }))
}

interface BillingCopy {
  title: string
  pay: { label: string; tip: string; url: string }
  other: { label: string; tip: string }
}

const NO_CREDITS: BillingCopy = {
  title: NO_CREDITS_TITLE,
  pay: { label: 'Add credits ↗', tip: 'Opens billing in the Anthropic Console', url: 'https://platform.claude.com/settings/billing' },
  other: { label: 'Use a Claude plan', tip: 'Sign in with a Claude subscription instead' }
}

const PAST_DUE: BillingCopy = {
  title: PAST_DUE_TITLE,
  pay: { label: 'Pay or renew ↗', tip: 'Opens billing on claude.ai', url: 'https://claude.ai/settings/billing' },
  other: { label: 'Use an API account', tip: 'Sign in with an Anthropic Console account instead' }
}

export function BillingCard({ id, message }: { id: string; message: string }) {
  const sessionId = useThreadSession()
  const live = useStore((s) => liveSignInCard(s.threads[sessionId], undefined, 'billing') === id)
  const openSignIn = useStore((s) => s.openSignIn)
  const retry = useRetry(sessionId)
  const copy = subscriptionPastDue(message) ? PAST_DUE : NO_CREDITS
  if (!live) return <DcRecord kind="lock">{copy.title}</DcRecord>
  return (
    <DecisionCard className="signin-card">
      <EngineSaid message={message}>{copy.title}</EngineSaid>
      <div className="dc-acts">
        <button type="button" className="dc-btn primary" data-tip={copy.pay.tip} onClick={() => window.open(copy.pay.url, '_blank')}>
          {copy.pay.label}
        </button>
        <button type="button" className="dc-btn" data-tip={copy.other.tip} onClick={() => openSignIn('thread', { engine: 'claude' })}>
          {copy.other.label}
        </button>
        {retry && (
          <button type="button" className="dc-btn" data-tip="Send it again" onClick={retry}>
            Retry
          </button>
        )}
      </div>
    </DecisionCard>
  )
}
