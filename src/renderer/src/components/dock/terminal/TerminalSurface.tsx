// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { InAppPlacement } from '@shared/protocol'
import { useStore } from '../../../store'
import { isShell, termShown } from '../../../store/term-items'
import { toolInWindow } from '../../../store/tool-scope'
import { PlacementShell } from '../../lib/placement/PlacementShell'
import { SmartRunsGroup } from '../../smartrun/SmartRunsGroup'
import { RunItem } from './RunItem'
import { TerminalsGroup } from './TerminalsGroup'
import { TerminalItem } from './TerminalItem'
import { focusComposer, TERMINAL_MODES } from './terminalTool'
import './termHostsMain'

export function TerminalSurface({ placement }: { placement: InAppPlacement }): React.JSX.Element | null {
  const inWindow = useStore((s) => toolInWindow(s, 'terminal'))
  const shown = useStore(termShown)
  if (inWindow) return null
  const aside = placement === 'full' ? <TermListColumn /> : undefined
  if (shown && isShell(shown)) return <TerminalItem placement={placement} info={shown} aside={aside} />
  if (shown) return <RunItem placement={placement} run={shown} aside={aside} />
  if (placement === 'full') return <NothingOpen aside={aside} />
  return <TerminalList placement={placement} />
}

function TerminalList({ placement }: { placement: InAppPlacement }): React.JSX.Element {
  const placeTerminal = useStore((s) => s.placeTerminal)
  const closeTerminalTool = useStore((s) => s.closeTerminalTool)
  return (
    <PlacementShell
      className="term-list-box"
      placement={placement}
      allowedModes={TERMINAL_MODES}
      onPlacement={placeTerminal}
      widthTool="terminal"
      label="Terminal"
      title={<span className="nm">Terminal</span>}
      onDockEscape={focusComposer}
      closeInDock
      onClose={closeTerminalTool}
      closeTitle="Close"
    >
      <TermListBody />
    </PlacementShell>
  )
}

function TermListColumn(): React.JSX.Element {
  return (
    <aside className="term-col" aria-label="Terminal list">
      <div className="ladder-head dock">
        <span className="nm">Terminal</span>
      </div>
      <TermListBody />
    </aside>
  )
}

function TermListBody(): React.JSX.Element {
  const activeId = useStore((s) => s.activeId)
  const projectId = useStore((s) => (s.activeId ? s.sessions.find((x) => x.id === s.activeId)?.projectId : undefined) ?? null)
  if (!activeId)
    return (
      <div className="pfacet-body">
        <div className="ov-empty">No active session.</div>
      </div>
    )
  return (
    <div className="t-list">
      {projectId && <TerminalsGroup sessionId={activeId} projectId={projectId} />}
      {projectId && <SmartRunsGroup projectId={projectId} />}
    </div>
  )
}

function NothingOpen({ aside }: { aside: React.ReactNode }): React.JSX.Element {
  const placeTerminal = useStore((s) => s.placeTerminal)
  const closeTerminalTool = useStore((s) => s.closeTerminalTool)
  return (
    <PlacementShell
      className="term-detail"
      placement="full"
      allowedModes={TERMINAL_MODES}
      onPlacement={placeTerminal}
      label="Terminal"
      title={null}
      aside={aside}
      closeInDock
      onClose={closeTerminalTool}
      closeTitle="Close"
    >
      <div className="term-none">No terminal open — New terminal opens one</div>
    </PlacementShell>
  )
}
