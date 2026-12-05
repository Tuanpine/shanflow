// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { WarmParkManager } from '../warm/warm-park'
import type { TurnGates } from './turn-seams'
import type { TurnEvents } from './turn-events'

export function wireGateHandOff(
  events: TurnEvents,
  warmPark: Pick<WarmParkManager, 'armGateWait' | 'cancelGateWait'>,
  gates: Pick<TurnGates, 'holdGates' | 'hasHeldGate' | 'hasOpenGate'>
): void {
  events.on('gateOpened', (id) =>
    warmPark.armGateWait(id, { hold: () => gates.holdGates(id), held: () => gates.hasHeldGate(id) })
  )
  const settled = (id: string): void => {
    if (!gates.hasOpenGate(id)) warmPark.cancelGateWait(id)
  }
  events.on('gateSettled', settled)
  events.on('gateCancelled', settled)
}
