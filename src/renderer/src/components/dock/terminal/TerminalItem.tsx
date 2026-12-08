// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { lazy, Suspense, useRef, useState, type ReactNode } from 'react'
import type { InAppPlacement, TerminalInfo } from '@shared/protocol'
import { useStore } from '../../../store'
import { overlayAbove } from '../../../store/surface-ladder'
import { PlacementShell } from '../../lib/placement/PlacementShell'
import { useKill } from './KillConfirm'
import { termHandle } from './termHosts'
import { TermFind } from './TermFind'
import { TermStopButton, TermTitle } from './TermTitle'
import { TermViewActions } from './TermViewActions'
import { focusComposer, TERMINAL_MODES } from './terminalTool'

const TermViewport = lazy(() => import('./TermViewport').then((m) => ({ default: m.TermViewport })))

const VA_SRC_KEY = 'va.src.terminal'

function loadVaSrc(): boolean {
  try {
    return localStorage.getItem(VA_SRC_KEY) === '1'
  } catch {
    return false
  }
}
function saveVaSrc(v: boolean): void {
  try {
    localStorage.setItem(VA_SRC_KEY, v ? '1' : '0')
  } catch {
  }
}

function InAppViewActions({ info }: { info: TerminalInfo }): React.JSX.Element {
  const quoteToComposer = useStore((s) => s.quoteToComposer)
  const seedAsideAttach = useStore((s) => s.seedAsideAttach)
  const [src, setSrc] = useState(loadVaSrc)
  return (
    <TermViewActions
      info={info}
      onQuote={quoteToComposer}
      onAside={seedAsideAttach}
      src={src}
      onSrc={(v) => {
        setSrc(v)
        saveVaSrc(v)
      }}
    />
  )
}

export function TerminalItem({ placement, info, aside }: { placement: InAppPlacement; info: TerminalInfo; aside?: ReactNode }): React.JSX.Element {
  const renameTerminal = useStore((s) => s.renameTerminal)
  const placeTerminal = useStore((s) => s.placeTerminal)
  const backToTermList = useStore((s) => s.backToTermList)
  const closeTerminalTool = useStore((s) => s.closeTerminalTool)
  const kill = useKill(info)
  const stage = useRef<HTMLDivElement>(null)

  return (
    <PlacementShell
      overlayAbove={() => kill.asking || overlayAbove(useStore.getState())}
      className={info.exit ? 'term-detail exited' : 'term-detail'}
      placement={placement}
      allowedModes={TERMINAL_MODES}
      onPlacement={placeTerminal}
      widthTool="terminal"
      label="Terminal"
      title={<TermTitle info={info} onRename={(name) => renameTerminal(info.projectId, info.terminalId, name)} />}
      dockFocusRing
      onDockEscape={focusComposer}
      contentOwnsEscape
      actions={
        <>
          <span className="td-proc">
            {info.exit ? (
              <button className="ladder-btn" data-tip="Remove terminal" onClick={() => void kill.ask()}>
                Remove
              </button>
            ) : (
              <>
                <TermStopButton terminalId={info.terminalId} />
                <button
                  className="ladder-btn td-kill"
                  data-tip="Kill shell"
                  onClick={() => void kill.ask()}
                >
                  Kill<span className="k-full">&nbsp;terminal</span>
                </button>
              </>
            )}
          </span>
          <span className="td-fw" role="separator" aria-orientation="vertical" />
        </>
      }
      {...(placement === 'full' ? { aside } : { backLabel: 'Terminal', backTitle: 'Back to Terminal', onBack: backToTermList })}
      closeInDock
      onClose={closeTerminalTool}
      closeTitle="Close"
    >
      <div className="term-stage" ref={stage}>
        <Suspense fallback={<div className="term-view" />}>
          <TermViewport terminalId={info.terminalId} />
        </Suspense>
        <TermFind key={info.terminalId} stage={stage} terminal={() => termHandle(info.terminalId)} />
        <InAppViewActions info={info} />
      </div>
      {kill.sheet}
    </PlacementShell>
  )
}
