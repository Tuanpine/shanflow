// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useStore } from '../../store'
import type { State } from '../../store/types'
import { codexStartBlocked } from '../composer/engine-models'
import { BUTTON, USE_ANOTHER_KEY, checkKindFor, reasonFor } from '../engines/engine-copy'
import { keyTip } from '../lib/chords'
import { trace } from '../lib/trace'

const log = trace('app')

export type StartFixKind = 'codex-key' | 'codex-settings' | 'codex-check'

export function startFixKind(s: State): StartFixKind | null {
  if (!codexStartBlocked(s)) return null
  const state = s.engineAuth.codex!.state
  return state === 'unsupported' ? 'codex-settings' : state === 'cant-start' ? 'codex-check' : 'codex-key'
}

const LABEL: Record<StartFixKind, string> = {
  'codex-key': USE_ANOTHER_KEY,
  'codex-settings': BUTTON.settings,
  'codex-check': BUTTON.check
}

const tipFor = (kind: StartFixKind, s: State): string =>
  kind === 'codex-key' ? 'Codex turned down the API key.' : (reasonFor(s.engineAuth.codex!) ?? '').replace(/`/g, '')

const ACT: Record<StartFixKind, (s: State) => void> = {
  'codex-key': (s) => s.openSignIn('new-session', { engine: 'codex', tab: 'apiKey' }),
  'codex-settings': (s) => s.openSettings('codex'),
  'codex-check': (s) => {
    if (!s.engineChecking) void s.checkEngineAgain(checkKindFor(s.engineAuth.codex?.state))
  }
}

export function runStartFix(kind: StartFixKind): void {
  log('start-fix', { kind })
  ACT[kind](useStore.getState())
}

export function StartFixSeat({ kind }: { kind: StartFixKind }) {
  const tip = useStore((s) => tipFor(kind, s))
  const checking = useStore((s) => kind === 'codex-check' && s.engineChecking)
  return (
    <button
      type="button"
      className="start-fix"
      data-tip={tip}
      {...keyTip('send')}
      disabled={checking}
      onClick={() => runStartFix(kind)}
    >
      {checking ? BUTTON.checking : LABEL[kind]}
    </button>
  )
}
