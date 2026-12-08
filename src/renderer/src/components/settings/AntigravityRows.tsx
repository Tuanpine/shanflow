// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { EngineAuth } from '@shared/protocol'
import { useStore } from '../../store'
import { AGY_CROSS_ENGINE_COPY, AGY_INSTALL_URL } from '../engines/engine-copy'
import { engineReason, engineStateWord } from '../engines/engine-words'
import { payLong } from '../engines/pay-line'
import { CheckAgain, Row } from './CodexRows'
import { CascadeNote, SetGroup, SettingRow, Switch } from './controls'

export function AgyStatusRow({ auth }: { auth: EngineAuth }) {
  return (
    <Row
      label="Status"
      teach={engineReason(auth)}
      lines={[engineStateWord('antigravity', auth.state)]}
      ctl={<CheckAgain engine="antigravity" />}
    />
  )
}

export function SignInRow({ auth }: { auth: EngineAuth }) {
  const openSignIn = useStore((s) => s.openSignIn)
  const signedIn = auth.state === 'ready'
  return (
    <Row
      label="Google account"
      teach="Signs in through the Antigravity CLI. ShanFlow never reads the login it keeps."
      lines={[signedIn ? payLong(auth) : undefined]}
      ctl={
        signedIn ? (
          <>
            <span className="prov-state">signed in</span>
            <button type="button" className="btn sm" onClick={() => openSignIn('settings', { engine: 'antigravity', signOut: true })}>
              Sign out…
            </button>
          </>
        ) : (
          auth.state === 'signed-out' && (
            <button type="button" className="btn sm" onClick={() => openSignIn('settings', { engine: 'antigravity' })}>
              Sign in…
            </button>
          )
        )
      }
    />
  )
}

function SetUpControls() {
  const openSignIn = useStore((s) => s.openSignIn)
  return (
    <>
      <a className="lnk" href={AGY_INSTALL_URL} target="_blank" rel="noreferrer">
        Install guide ↗
      </a>
      <button type="button" className="btn sm" onClick={() => openSignIn('settings', { engine: 'antigravity' })}>
        Set up…
      </button>
    </>
  )
}

export function AgyCliRow({ auth }: { auth: EngineAuth }) {
  const { binary } = auth
  if (!binary) {
    return auth.state === 'missing' ? <Row label="Antigravity CLI" teach="Google’s `agy`, installed on this computer." ctl={<SetUpControls />} /> : null
  }
  return (
    <Row
      label="Antigravity CLI"
      teach={`Google’s \`agy\`, at ${binary.path}`}
      ctl={<span className="prov-state">installed · {binary.version}</span>}
    />
  )
}

export function CrossEngineRow() {
  const on = useStore((s) => s.agyCrossEngine)
  const setOn = useStore((s) => s.setAgyCrossEngine)
  return (
    <SetGroup label="Advanced">
      <SettingRow label="Other agents" teach={AGY_CROSS_ENGINE_COPY.teach} consq={AGY_CROSS_ENGINE_COPY.risk}>
        <Switch ariaLabel="Let other agents reach Antigravity" on={on} onChange={setOn} />
      </SettingRow>
    </SetGroup>
  )
}
