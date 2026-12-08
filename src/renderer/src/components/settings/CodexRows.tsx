// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ReactNode } from 'react'
import type { EngineAuth, ExternalEngine } from '@shared/protocol'
import { useStore } from '../../store'
import {
  BUTTON,
  CODEX_INSTALL_URL,
  ENV_NOTE,
  RESTART_PENDING,
  DOWNLOAD_TEACH,
  canDownload,
  downloadLine,
  newerThanTestedLine,
  reasonFor
} from '../engines/engine-copy'
import { planShort } from '../engines/pay-line'
import { useCheckAgain } from '../newsession/EngineNotice'
import { trace } from '../lib/trace'
import { InfoDot } from './controls'
import { FactDot } from '../lib/FactDot'
import { codexStateWord } from './EngineStatus'

const log = trace('settings')

export interface RowProps {
  label: string
  teach?: string | undefined
  ctl: ReactNode
  lines?: (string | undefined)[]
  lineTip?: string | undefined
}

export function Row({ label, teach, ctl, lines = [], lineTip }: RowProps) {
  return (
    <div className="set-row" data-teach={teach}>
      <div className="info">
        <span className="lbl-row">
          <b>{label}</b>
          {teach && <InfoDot teach={teach} />}
        </span>
        {lines.filter(Boolean).map((line) => (
          <span key={line} className="consq" data-tip={lineTip}>
            {line}
          </span>
        ))}
      </div>
      <div className="ctl">{ctl}</div>
    </div>
  )
}

export function CheckAgain({ engine = 'codex' }: { engine?: ExternalEngine }) {
  const checking = useStore((s) => s.engineChecking)
  const checkAgain = useCheckAgain(engine)
  return (
    <button type="button" className="btn sm" disabled={checking} onClick={checkAgain}>
      {checking ? BUTTON.checking : BUTTON.check}
    </button>
  )
}

function BinaryLinks({ auth }: { auth: EngineAuth }) {
  const chooseEngineBinary = useStore((s) => s.chooseEngineBinary)
  const clearEngineBinary = useStore((s) => s.clearEngineBinary)
  const choose = (): void => {
    log('write', { scope: 'app', key: 'codexBinaryPath', value: 'dialog' })
    void chooseEngineBinary()
  }
  const automatic = (): void => {
    log('write', { scope: 'app', key: 'codexBinaryPath', value: 'automatic' })
    void clearEngineBinary()
  }
  return (
    <>
      {auth.binary?.source === 'setting' && (
        <button type="button" className="reset-link" onClick={automatic}>
          {BUTTON.automatic}
        </button>
      )}
      <button type="button" className="reset-link" onClick={choose}>
        {BUTTON.choose}
      </button>
    </>
  )
}

export function SignInRow() {
  const openSignIn = useStore((s) => s.openSignIn)
  return (
    <Row
      label="Account"
      teach="Sign in with your ChatGPT account, or with an OpenAI API key. Codex keeps the login, shared with your other Codex tools."
      ctl={
        <button type="button" className="btn sm" onClick={() => openSignIn('settings', { engine: 'codex' })}>
          Sign in…
        </button>
      }
    />
  )
}

export function DownloadRow({ auth }: { auth: EngineAuth }) {
  const downloadEngine = useStore((s) => s.downloadEngine)
  const { download } = auth
  if (!download || !canDownload(auth)) return null
  const { received, installing, error } = download
  const running = received !== undefined || installing === true
  const start = (): void => {
    log('write', { scope: 'app', key: 'codexDownload', value: download.version })
    void downloadEngine()
  }
  return (
    <Row
      label={`Download Codex ${download.version}`}
      teach={DOWNLOAD_TEACH}
      lines={[downloadLine(download)]}
      lineTip={download.errorDetail}
      ctl={
        <button type="button" className="btn sm" disabled={running} onClick={start}>
          {error && !running ? 'Try again' : 'Download'}
        </button>
      }
    />
  )
}

export function InstallRows({ auth }: { auth: EngineAuth }) {
  return (
    <>
      <DownloadRow auth={auth} />
      <Row
        label="Install Codex"
        teach="Install Codex yourself, sign in with codex login, and it shows up here and on the New session page."
        ctl={
          <a className="lnk" href={CODEX_INSTALL_URL} target="_blank" rel="noreferrer">
            How to install ↗
          </a>
        }
      />
      <Row
        label="Already installed?"
        teach={reasonFor(auth)}
        ctl={
          <>
            <CheckAgain />
            <BinaryLinks auth={auth} />
          </>
        }
      />
    </>
  )
}

export function StatusRow({ auth }: { auth: EngineAuth | undefined }) {
  return (
    <Row
      label="Status"
      teach={auth && reasonFor(auth)}
      lines={[codexStateWord(auth?.state ?? 'unknown')]}
      ctl={<CheckAgain />}
    />
  )
}

export function AccountRow({ auth }: { auth: EngineAuth }) {
  const openSignIn = useStore((s) => s.openSignIn)
  return (
    <Row
      label="Account"
      teach="Your own Codex login, shared with every Codex tool on this computer. Signing out signs them all out. ShanFlow never stores it."
      ctl={
        <>
          <span className="prov-state">{auth.email ?? planShort(auth)}</span>
          <button type="button" className="btn sm" onClick={() => openSignIn('settings', { engine: 'codex', signOut: true })}>
            Sign out…
          </button>
        </>
      }
    />
  )
}

export function VersionRow({ auth }: { auth: EngineAuth }) {
  const { binary } = auth
  return (
    <Row
      label="Version"
      teach={binary && (binary.source === 'managed' ? `Downloaded by ShanFlow: ${binary.path}` : `The Codex installed on this computer: ${binary.path}`)}
      lines={[
        newerThanTestedLine(auth),
        auth.restartPending && RESTART_PENDING,
        binary?.source === 'env' ? ENV_NOTE : undefined
      ]}
      ctl={
        <>
          <span className="prov-state">
            installed
            {binary?.version && (
              <>
                <FactDot />
                {binary.version}
              </>
            )}
          </span>
          <BinaryLinks auth={auth} />
        </>
      }
    />
  )
}
