// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useStore } from '../../store'
import { PlacementShell } from '../lib/placement/PlacementShell'
import { ChangesListPane } from './ChangesListPane'
import { ReviewDockReader } from './ReviewDockReader'
import { REVIEW_RUNGS } from './placement'
import { escHeldElsewhere } from './reviewEsc'
import { usePlaceChanges } from './usePlaceChanges'

export function ChangesFloat(): React.JSX.Element {
  const reading = useStore((s) => s.reviewDocked)
  const hideChanges = useStore((s) => s.hideChanges)
  const onPlacement = usePlaceChanges(null)
  return (
    <PlacementShell
      placement="float"
      allowedModes={REVIEW_RUNGS}
      onPlacement={onPlacement}
      label="Changes"
      title="Changes"
      head={false}
      widthTool="changes"
      overlayAbove={() => escHeldElsewhere(useStore.getState())}
      onClose={hideChanges}
      closeTitle="Close Changes"
      className="changes-float"
    >
      {reading ? <ReviewDockReader placement="float" /> : <ChangesListPane placement="float" />}
    </PlacementShell>
  )
}
