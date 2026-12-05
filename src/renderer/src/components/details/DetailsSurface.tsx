// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useStore } from '../../store'
import { overlayAbove } from '../../store/surface-ladder'
import { PlacementShell } from '../lib/placement/PlacementShell'
import type { InWindowPlacement, PlacementMode } from '../lib/placement/mode'
import { DetailsPanel } from './DetailsPanel'

const MODES: PlacementMode[] = ['popover', 'float', 'dock', 'full']

const aboveDetails = (): boolean => overlayAbove(useStore.getState()) || !!document.querySelector('.dtl-beside')

export function DetailsSurface({ placement }: { placement: InWindowPlacement }): React.JSX.Element {
  const sessionId = useStore((s) => s.activeId)
  const setPlacement = useStore((s) => s.setDetailsPlacement)
  const close = useStore((s) => (placement === 'dock' ? s.toggleDockCollapsed : s.closeDetails))
  return (
    <PlacementShell
      className="dtl-surface"
      placement={placement}
      allowedModes={MODES}
      onPlacement={setPlacement}
      widthTool="details"
      draggable
      resizable
      floatOpening="360px"
      label="Details"
      title={<span className="nm">Details</span>}
      closeInDock
      onClose={close}
      closeTitle="Close"
      overlayAbove={aboveDetails}
    >
      {sessionId ? (
        <DetailsPanel sessionId={sessionId} />
      ) : (
        <div className="pfacet-body">
          <div className="ov-empty">No active session.</div>
        </div>
      )}
    </PlacementShell>
  )
}
