// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useState } from 'react'
import type { SmartRunView } from '@shared/protocol'
import { TermRow } from '../../components/dock/terminal/TermRow'
import { shellState } from '../../components/dock/terminal/shellState'
import { disposeHost } from '../../components/dock/terminal/termHosts'
import { SmartRunRowView } from '../../components/smartrun/SmartRunRowView'
import { asksFirst } from '../../components/smartrun/runMeta'
import { clearRunPending, markRunPending, selectInWindow, useTerminalWindow } from './terminalWindowState'

const NOTE_MS = 4000

const OPEN_NOTE: Record<string, string> = {
  limit: 'The index is bounded — 3 shells per session, not a multiplexer. Close one to open another.',
  'no-pty': 'Terminal unavailable — the shell isn’t wired up in this build yet.',
  'spawn-failed': 'The shell didn’t start — try again',
  'session-not-found': 'This session isn’t ready for a shell yet'
}

export function runSmartRunInWindow(run: SmartRunView): void {
  markRunPending(run.id, 'starting')
  void window.api.runSmartRun(run.id, useTerminalWindow.getState().scope?.sessionId)
}

export function stopSmartRunInWindow(run: SmartRunView): void {
  markRunPending(run.id, 'stopping')
  void window.api.stopSmartRun(run.id)
}

export function restartSmartRunInWindow(run: SmartRunView): void {
  markRunPending(run.id, 'restarting')
  void window.api
    .restartSmartRun(run.id)
    .catch(() => {})
    .finally(() => clearRunPending(run.id, 'restarting'))
}

export const openRunAddressInWindow = (url: string): void => void window.open(url)

export const RISK_WAITS = 'Run it from the main window'

export function TerminalWindowList(): React.JSX.Element {
  const { terminals, runs, pending, sel, scope } = useTerminalWindow()
  const [note, setNote] = useState<string | null>(null)

  useEffect(() => {
    if (!note) return
    const t = setTimeout(() => setNote(null), NOTE_MS)
    return () => clearTimeout(t)
  }, [note])

  const onNew = async (): Promise<void> => {
    if (!scope) return
    const res = await window.api.openTerminal(scope.sessionId, { cols: 80, rows: 24 }).catch(() => null)
    if (res && 'terminalId' in res) selectInWindow({ kind: 'shell', id: res.terminalId })
    else setNote(OPEN_NOTE[res?.reason ?? 'no-pty'] ?? null)
  }

  return (
    <aside className="tw-list t-list" aria-label="Terminals">
      <div className="term-group" role="group" aria-label="Terminals">
        <div className="t-grp">Terminals</div>
        {terminals.map((t) => (
          <TermRow
            key={t.terminalId}
            info={t}
            state={shellState(t)}
            selected={sel?.kind === 'shell' && sel.id === t.terminalId}
            onOpen={() => selectInWindow({ kind: 'shell', id: t.terminalId })}
            onRename={(name) => void window.api.renameTerminal(t.terminalId, name)}
            onRemove={
              t.exit
                ? () => {
                    disposeHost(t.terminalId)
                    void window.api.closeTerminal(t.terminalId)
                  }
                : undefined
            }
          />
        ))}
        <button className="term-row new" onClick={() => void onNew()}>
          <span className="np">＋</span>New terminal
        </button>
        {note && (
          <div className="term-note" role="status">
            {note}
          </div>
        )}
      </div>
      <div className="srun-group" role="group" aria-label="Smart runs">
        <div className="t-grp">Smart runs</div>
        {runs.map((run) => (
          <SmartRunRowView
            key={run.id}
            run={run}
            pending={pending[run.id]}
            selected={sel?.kind === 'run' && sel.id === run.id}
            onOpen={() => selectInWindow({ kind: 'run', id: run.id })}
            onRun={() => runSmartRunInWindow(run)}
            onStop={() => stopSmartRunInWindow(run)}
            onOpenAddress={openRunAddressInWindow}
            runWaiting={asksFirst(run) ? RISK_WAITS : undefined}
          />
        ))}
      </div>
    </aside>
  )
}
