// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentEngine, EngineAuth } from '@shared/protocol'
import { ENGINE_NAME } from '@shared/codex'
import { useStore } from '../../store'
import { claudeNeedsSetUp, claudeSignedOut } from '../../store/sign-in-state'
import { ENGINE_MARK } from '../icons'
import { STATUS_WORD, canDownload } from '../engines/engine-copy'
import { codexStateWord } from '../settings/EngineStatus'

interface RowState {
  dot?: 'warn'
  word?: string | undefined
  action?: { label: string; run: () => void } | undefined
}

const signedOut = (run: () => void): RowState => ({ dot: 'warn', word: 'Not signed in', action: { label: 'Sign in…', run } })
const notInstalled = (run: () => void): RowState => ({ word: STATUS_WORD.missing, action: { label: 'Set up…', run } })

const NEEDS: Record<AgentEngine, string> = {
  codex: 'Works with a free ChatGPT account',
  claude: 'Needs a Claude Pro or Max plan'
}

function EngineRow({ engine, row }: { engine: AgentEngine; row: RowState }) {
  const Mark = ENGINE_MARK[engine]
  return (
    <div className="fr-eng" data-engine={engine}>
      <Mark aria-hidden />
      <span className="fr-n">
        <b>{ENGINE_NAME[engine]}</b>
        <small>{NEEDS[engine]}</small>
      </span>
      <span className="fr-r">
        {row.dot && <span className={`fr-dot ${row.dot}`} />}
        {row.word}
        {row.action && (
          <button type="button" className="btn" onClick={row.action.run}>
            {row.action.label}
          </button>
        )}
      </span>
    </div>
  )
}

function codexRow(auth: EngineAuth | undefined, open: () => void, settings: () => void): RowState {
  if (!auth) return {}
  switch (auth.state) {
    case 'signed-out':
    case 'rejected':
      return signedOut(open)
    case 'missing':
    case 'unsupported':
      return { word: STATUS_WORD[auth.state], action: { label: 'Set up…', run: canDownload(auth) ? open : settings } }
    default:
      return { word: codexStateWord(auth.state) }
  }
}

export function EngineRows() {
  const claudeOut = useStore(claudeSignedOut)
  const claudeSetUp = useStore(claudeNeedsSetUp)
  const codex = useStore((s) => s.engineAuth.codex)
  const openSignIn = useStore((s) => s.openSignIn)
  const openSettings = useStore((s) => s.openSettings)

  return (
    <>
      <div className="fr-engs">
        <EngineRow engine="codex" row={codexRow(codex, () => openSignIn('first-run', { engine: 'codex' }), () => openSettings('codex'))} />
        <EngineRow
          engine="claude"
          row={claudeSetUp ? notInstalled(() => openSignIn('first-run')) : claudeOut ? signedOut(() => openSignIn('first-run')) : {}}
        />
      </div>
      <div className="fr-either">Either one is enough.</div>
    </>
  )
}
