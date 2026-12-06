// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { EngineState, UsageDimValue } from '@shared/protocol'
import { EXTERNAL_ENGINES } from '@shared/engines'
import type { Slice, StoreGet, StoreSet } from './kit'
import { trace } from '../../components/lib/trace'
import { usage } from '../../usage'
import { signInNeed } from '../sign-in-state'

const api = window.api
const log = trace('store')

export type SignInTarget =
  | { engine: 'claude' }
  | { engine: 'codex'; tab?: 'chatgpt' | 'apiKey' | undefined }
  | { engine: 'antigravity'; verify?: true | undefined }

export interface SignInSlice {
  claudeSignedIn: boolean | null
  claudeCodeInstalled: boolean
  codexFreshLogin: boolean
  codexKeyRejected: boolean
  signIn: SignInTarget | null
  checkClaudeSignIn(): Promise<boolean | null>
  markClaudeSignedIn(): void
  markCodexSignedIn(): void
  openSignIn(entry: UsageDimValue<'entry'>, target?: SignInTarget): void
  closeSignIn(): void
}

const signedIn = (set: StoreSet, get: StoreGet): void => {
  const was = get().claudeSignedIn
  set((s) => ({ claudeSignedIn: true, authError: null, signIn: s.signIn?.engine === 'claude' ? null : s.signIn }))
  if (was !== false) return
  void get().refreshAccount()
  api
    .getSupportedModels()
    .then((models) => {
      if (models.length > 0) get().setSupportedModels(models)
      return get().refreshAccount()
    })
    .catch((err: unknown) => log.warn('getSupportedModels-failed', { err: String(err) }))
}

let inFlight: Promise<boolean | null> | null = null

export const createSignInSlice: Slice<SignInSlice> = (set, get) => ({
  claudeSignedIn: null,
  claudeCodeInstalled: false,
  codexFreshLogin: false,
  codexKeyRejected: false,
  signIn: null,

  checkClaudeSignIn: () => {
    inFlight ??= Promise.resolve()
      .then(() => api.getClaudeSignIn())
      .then((r) => {
        if (!r) return null
        set({ claudeCodeInstalled: r.claudeCode })
        if (r.signedIn) signedIn(set, get)
        else set({ claudeSignedIn: false })
        return r.signedIn
      })
      .catch((err: unknown) => {
        log.warn('getClaudeSignIn-failed', { err: String(err) })
        return null
      })
      .finally(() => (inFlight = null))
    return inFlight
  },

  markClaudeSignedIn: () => signedIn(set, get),
  markCodexSignedIn: () => {
    set({ codexFreshLogin: true, codexKeyRejected: false, signIn: null })
    void get().loadEngineAuth('read')
  },
  openSignIn: (entry, target = { engine: 'claude' }) => {
    usage.count('signIn.opened', { engine: target.engine, need: signInNeed(get(), target.engine), entry })
    set({ signIn: target })
  },
  closeSignIn: () => {
    set({ signIn: null })
    void get().checkClaudeSignIn()
    void get().loadEngineAuth('read')
  }
})

const REREAD: ReadonlySet<EngineState | undefined> = new Set(['signed-out', 'rejected', 'unknown'])

let unwatch: (() => void) | null = null

export function watchSignIn(get: StoreGet): void {
  unwatch?.()
  void get().checkClaudeSignIn()
  const onFocus = (): void => {
    if (get().claudeSignedIn !== true) void get().checkClaudeSignIn()
    const { antigravity } = get().engineAuth
    if (antigravity && REREAD.has(antigravity.state)) void get().loadEngineAuth(undefined, 'antigravity')
    if (EXTERNAL_ENGINES.some((e) => REREAD.has(get().engineAuth[e]?.state))) void get().loadEngineAuth('read')
  }
  window.addEventListener('focus', onFocus)
  unwatch = () => window.removeEventListener('focus', onFocus)
}
