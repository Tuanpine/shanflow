// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { docZoom } from '../../../fontScale'
import { DragEdge } from './DragEdge'
import { FLOAT_STRIP_PX, PANEL_FLOOR_PX, THREAD_MIN_PX } from './mode'
import { setToolWidth, type WidthSlot } from './widths'

export function paneStop(pane: HTMLElement | null, keep: number): number {
  const main = document.querySelector('.main')
  if (!pane || !main) return PANEL_FLOOR_PX
  const room = (pane.getBoundingClientRect().right - main.getBoundingClientRect().left) / docZoom()
  return Math.max(PANEL_FLOOR_PX, room - keep)
}

const paneWidth = (pane: HTMLElement | null): number => (pane ? pane.getBoundingClientRect().width / docZoom() : PANEL_FLOOR_PX)

export function ToolEdge({
  tool,
  slot,
  pane,
  className
}: {
  tool: string
  slot: WidthSlot
  pane: () => HTMLElement | null
  className?: string | undefined
}): React.JSX.Element {
  return (
    <DragEdge
      label="Resize the panel"
      className={className}
      width={() => paneWidth(pane())}
      max={() => paneStop(pane(), slot === 'float' ? FLOAT_STRIP_PX : THREAD_MIN_PX)}
      set={(px) => setToolWidth(tool, slot, px)}
    />
  )
}
