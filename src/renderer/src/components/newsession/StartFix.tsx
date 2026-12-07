// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useStore } from '../../store'
import type { State } from '../../store/types'
import type { AgentEngine, ExternalEngine } from '@shared/protocol'
import { ENGINE_NAME } from '@shared/engines'
import { CODEX_SIGN_IN_TITLE } from '@shared/sign-in-title'
import { engineNeed } from '../../store/engine-ready'
import { newEngineView, newViewEngine, startBlocked } from '../composer/engine-models'
import { BUTTON, USE_ANOTHER_KEY, checkKindFor } from '../engines/engine-copy'
import { engineReason } from '../engines/engine-words'
import { keyTip } from '../lib/chords'
import { trace } from '../lib/trace'

const log = trace('app')

type Fix = 'sign-in' | 'key' | 'settings' | 'check'
export type StartFixKind = `${AgentEngine}-${Fix}`

export function startFixKind(s: State): StartFixKind | null {
  if (!s.activeId && engineNeed(s, newViewEngine(s)) === 'sign-in') return `${newViewEngine(s)}-sign-in`
  const engine = newEngineView(s)
  if (!engine || !startBlocked(s)) return null
  const state = s.engineAuth[engine]!.state
  const fix: Fix = state === 'unsupported' ? 'settings' : state === 'cant-start' ? 'check' : engine === 'codex' ? 'key' : 'check'
  return `${engine}-${fix}`
}

function parse(kind: StartFixKind): [ExternalEngine, Fix] {
  const at = kind.indexOf('-')
  return [kind.slice(0, at) as ExternalEngine, kind.slice(at + 1) as Fix]
}

const LABEL: Record<Fix, string> = { 'sign-in': 'Sign in', key: USE_ANOTHER_KEY, settings: BUTTON.settings, check: BUTTON.check }

function tipFor(kind: StartFixKind, s: State): string {
  const [engine, fix] = parse(kind)
  if (fix === 'sign-in') return `${ENGINE_NAME[engine]} isn’t signed in.`
  if (fix === 'key') return `${CODEX_SIGN_IN_TITLE.key}.`
  return (engineReason(s.engineAuth[engine]!) ?? '').replace(/`/g, '')
}

function act(kind: StartFixKind, s: State): void {
  const [engine, fix] = parse(kind)
  if (fix === 'sign-in') return s.openSignIn('new-session', { engine })
  if (fix === 'key') return s.openSignIn('new-session', { engine: 'codex', tab: 'apiKey' })
  if (fix === 'settings') return s.openSettings(engine)
  if (!s.engineChecking) void s.checkEngineAgain(checkKindFor(s.engineAuth[engine]?.state, engine), engine)
}

export function runStartFix(kind: StartFixKind): void {
  log('start-fix', { kind })
  act(kind, useStore.getState())
}

export function StartFixSeat({ kind }: { kind: StartFixKind }) {
  const tip = useStore((s) => tipFor(kind, s))
  const checking = useStore((s) => kind.endsWith('-check') && s.engineChecking)
  return (
    <button
      type="button"
      className="start-fix"
      data-tip={tip}
      {...keyTip('send')}
      disabled={checking}
      onClick={() => runStartFix(kind)}
    >
      {checking ? BUTTON.checking : LABEL[parse(kind)[1]]}
    </button>
  )
}
