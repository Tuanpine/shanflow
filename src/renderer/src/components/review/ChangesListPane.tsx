// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useStore } from '../../store'
import { SurfaceHead } from '../lib/placement/SurfaceHead'
import { ChangesPanel } from '../ChangesPanel'
import { REVIEW_RUNGS, type ReaderPlacement } from './placement'
import { useCloseChanges, usePlaceChanges } from './usePlaceChanges'

export function ChangesListPane({ placement }: { placement: ReaderPlacement }): React.JSX.Element {
  const tmOn = useStore((s) => s.tmOn)
  const narrow = placement !== 'full'
  const onPlacement = usePlaceChanges(null)
  const close = useCloseChanges()
  return (
    <>
      <SurfaceHead
        dock
        title={<span className="chg-title">{tmOn ? 'History' : 'Changes'}</span>}
        placement={placement}
        allowedModes={narrow ? REVIEW_RUNGS : []}
        onPlacement={onPlacement}
        switcherLabel="Changes placement"
        {...(narrow ? { onClose: close, closeTitle: 'Close Changes' } : {})}
      />
      <div className="pfacet show">
        <ChangesPanel />
      </div>
    </>
  )
}
