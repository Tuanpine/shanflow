// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { EngineAuth, EngineState, ExternalEngine } from '@shared/protocol'
import { SIGNED_OUT_BANNER, reasonFor, type EngineBanner } from './engine-copy'

const CODEX_WORD: Record<Exclude<EngineState, 'ready'>, string> = {
  'signed-out': 'Signed out',
  rejected: 'Signed out',
  missing: 'Not installed',
  unknown: 'Checking…',
  unsupported: 'Unsupported version',
  'cant-start': 'Can’t start'
}

const AGY_WORD: Record<Exclude<EngineState, 'ready'>, string> = {
  'signed-out': 'Not signed in',
  rejected: 'Not signed in',
  missing: 'Not installed',
  unknown: 'Checking…',
  unsupported: 'Unsupported version',
  'cant-start': 'Couldn’t start'
}

export const engineStateWord = (engine: ExternalEngine, state: EngineState): string =>
  state === 'ready' ? 'Ready' : (engine === 'codex' ? CODEX_WORD : AGY_WORD)[state]

function agyReason(auth: EngineAuth): string | undefined {
  switch (auth.state) {
    case 'missing':
      return 'Install Google’s Antigravity CLI (`agy`) to run sessions on it.'
    case 'unsupported':
      return 'This build can’t talk to this version of the Antigravity CLI.'
    case 'cant-start':
      return '`agy` couldn’t start. Check again in a minute.'
    case 'signed-out':
    case 'rejected':
      return 'Sign in with your Google account to run Antigravity.'
    default:
      return undefined
  }
}

export function engineReason(auth: EngineAuth): string | undefined {
  return auth.engine === 'codex' ? reasonFor(auth) : agyReason(auth)
}

export function agyBannerFor(auth: EngineAuth): EngineBanner | undefined {
  switch (auth.state) {
    case 'signed-out':
    case 'rejected':
      return { ...SIGNED_OUT_BANNER, action: 'signIn' }
    case 'missing':
      return { word: 'Antigravity CLI not installed', message: '— set it up here.', action: 'signIn' }
    case 'unsupported':
      return { word: 'Antigravity CLI unsupported', message: '— update it, then check again in Settings → Antigravity.', action: 'settings' }
    case 'cant-start':
      return { word: 'Antigravity can’t start', message: '— check again in a minute.', action: 'check' }
    default:
      return undefined
  }
}
