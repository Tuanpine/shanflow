// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { TerminalInfo } from '@shared/protocol'
import { useStore } from '../../../store'
import { useDismiss } from '../../lib/overlay/useDismiss'
import { useConfirmKeys } from '../../lib/overlay/useConfirmKeys'
import { keyText } from '../../lib/chords'
import { disposeHost } from './termHosts'
import { knowsForeground } from './termLive'

export function useKill(info: TerminalInfo): { ask: () => Promise<void>; asking: boolean; sheet: React.JSX.Element | null } {
  const killTerminal = useStore((s) => s.killTerminal)
  const [asking, setAsking] = useState<{ command: string | null } | null>(null)
  const kill = (): void => {
    setAsking(null)
    disposeHost(info.terminalId)
    killTerminal(info.sessionId, info.terminalId)
  }
  const ask = async (): Promise<void> => {
    if (info.exit || (!info.busy && knowsForeground(info))) return kill()
    const command = await window.api.terminalCommand(info.terminalId).catch(() => null)
    setAsking({ command })
  }
  const sheet = asking && (
    <KillConfirm name={info.name} command={asking.command} onKill={kill} onCancel={() => setAsking(null)} />
  )
  return { ask, asking: asking !== null, sheet }
}

export function KillConfirm({
  name,
  command,
  onKill,
  onCancel
}: {
  name: string
  command: string | null
  onKill: () => void
  onCancel: () => void
}): React.JSX.Element {
  const ref = useRef<HTMLDivElement>(null)
  const id = useId()
  useDismiss(true, ref, onCancel)
  useConfirmKeys(ref, true)
  return createPortal(
    <div className="exit-scrim">
      <div
        className="sheet kill-confirm"
        ref={ref}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={`${id}-t`}
        aria-describedby={`${id}-b`}
      >
        <div className="sheet-head">
          <b id={`${id}-t`}>Kill “{name}”?</b>
        </div>
        <div className="sheet-body" id={`${id}-b`}>
          {command ? (
            <>
              <code>{command}</code> is running
            </>
          ) : (
            'Anything running in it stops too.'
          )}
        </div>
        <div className="sheet-actions">
          <button type="button" className="btn default" autoFocus onClick={onCancel}>
            Cancel <span className="key">{keyText({ key: 'Escape' })}</span>
          </button>
          <button type="button" className="btn danger" data-tip="Kill shell" onClick={onKill}>
            Kill
          </button>
        </div>
      </div>
    </div>,
    document.body
  )
}
